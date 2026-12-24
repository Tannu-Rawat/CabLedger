import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { AuditEntry, Bill, BusinessSettings } from '../types';
import { formatBillSequence } from '../utils/formatCurrency';
import { db, isFirebaseConfigured } from './firebase';
import { localStore } from './localStore';

const COUNTER_DOC = 'bills';

function extractNumericSuffix(billNumber: string): number | null {
  const match = billNumber.match(/(\d+)\s*$/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function createAuditEntry(
  billId: string,
  billNumber: string,
  action: AuditEntry['action'],
  note: string,
  userEmail: string
): AuditEntry {
  return {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    billId,
    billNumber,
    action,
    note,
    timestamp: new Date().toISOString(),
    userEmail: userEmail || 'owner',
  };
}

async function appendAuditLog(entry: AuditEntry): Promise<void> {
  localStore.addAuditLog(entry);
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'auditLogs', entry.id), {
        ...entry,
        serverTimestamp: serverTimestamp(),
      });
    } catch {
      // Do not fail primary bill save if audit append hits transient offline state
    }
  }
}

export async function fetchNextBillNumberPreview(settings: BusinessSettings): Promise<string> {
  const baseStart = Math.max(1, settings.startingBillNumber || 1);
  let lastNum = baseStart - 1;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'counters', COUNTER_DOC));
      if (snap.exists()) {
        const current = Number(snap.data()?.currentNumber) || 0;
        lastNum = Math.max(lastNum, current);
      }
    } catch {
      lastNum = Math.max(lastNum, localStore.getCounter());
    }
  } else {
    lastNum = Math.max(lastNum, localStore.getCounter());
  }

  // Never suggest a number already used by an existing bill
  const bills = localStore.getBills();
  for (const bill of bills) {
    if (bill.billSequence && bill.billSequence > lastNum) {
      lastNum = bill.billSequence;
    }
  }

  return formatBillSequence(settings.billPrefix, lastNum + 1);
}

export async function fetchAllBills(maxCount = 200): Promise<Bill[]> {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'bills'), orderBy('createdAt', 'desc'), limit(maxCount));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Bill, 'id'>) }));
      localStore.saveBills(list);
      return list;
    } catch {
      return sortBillsNewestFirst(localStore.getBills());
    }
  }
  return sortBillsNewestFirst(localStore.getBills());
}

export function sortBillsNewestFirst(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => {
    const dateDiff = (b.billDate || '').localeCompare(a.billDate || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export async function fetchAuditLogsForBill(billId: string): Promise<AuditEntry[]> {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(
        collection(db, 'auditLogs'),
        where('billId', '==', billId),
        orderBy('timestamp', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, 'id'>) }));
    } catch {
      return localStore.getAuditLogs().filter((e) => e.billId === billId);
    }
  }
  return localStore.getAuditLogs().filter((e) => e.billId === billId);
}

export interface SaveBillOptions {
  bill: Bill;
  isNew: boolean;
  isBillNumberManual: boolean;
  settings: BusinessSettings;
  userEmail: string;
}

/**
 * Safely creates or updates a bill.
 * When issuing a new auto-numbered bill in Firestore mode, runs a transaction
 * against counters/bills so two concurrent taps can never produce the same number.
 */
export async function saveBill(options: SaveBillOptions): Promise<Bill> {
  const { bill, isNew, isBillNumberManual, settings, userEmail } = options;
  const now = new Date().toISOString();
  const billId = isNew
    ? `bill_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    : bill.id;

  const baseStart = Math.max(1, settings.startingBillNumber || 1);

  if (isFirebaseConfigured && db) {
    const firestore = db;
    const saved = await runTransaction(firestore, async (tx) => {
      const counterRef = doc(firestore, 'counters', COUNTER_DOC);
      const counterSnap = await tx.get(counterRef);
      const currentCounter = counterSnap.exists()
        ? Math.max(baseStart - 1, Number(counterSnap.data()?.currentNumber) || 0)
        : baseStart - 1;

      let finalBillNumber = bill.billNumber.trim();
      let finalSequence = bill.billSequence;

      if (isNew && bill.status === 'issued') {
        if (!isBillNumberManual) {
          const nextSeq = currentCounter + 1;
          finalSequence = nextSeq;
          finalBillNumber = formatBillSequence(settings.billPrefix, nextSeq);
          tx.set(counterRef, { currentNumber: nextSeq, updatedAt: serverTimestamp() }, { merge: true });
        } else {
          const parsed = extractNumericSuffix(finalBillNumber);
          if (parsed && parsed > currentCounter) {
            finalSequence = parsed;
            tx.set(counterRef, { currentNumber: parsed, updatedAt: serverTimestamp() }, { merge: true });
          }
        }
      }

      const payload: Bill = {
        ...bill,
        id: billId,
        billNumber: finalBillNumber,
        billSequence: finalSequence,
        billNumberOverridden: isBillNumberManual,
        createdAt: isNew ? now : bill.createdAt || now,
        updatedAt: now,
      };

      tx.set(
        doc(firestore, 'bills', billId),
        {
          ...payload,
          serverUpdatedAt: serverTimestamp(),
          ...(isNew ? { serverCreatedAt: serverTimestamp() } : {}),
        },
        { merge: true }
      );

      return payload;
    });

    // Keep local mirror updated
    const current = localStore.getBills();
    const updatedList = isNew
      ? [saved, ...current]
      : current.map((b) => (b.id === saved.id ? saved : b));
    localStore.saveBills(sortBillsNewestFirst(updatedList));
    if (saved.billSequence && saved.billSequence > localStore.getCounter()) {
      localStore.setCounter(saved.billSequence);
    }

    await appendAuditLog(
      createAuditEntry(
        saved.id,
        saved.billNumber,
        isNew ? (saved.status === 'issued' ? 'issued' : 'created') : 'edited',
        isBillNumberManual
          ? `Bill ${saved.status} with custom bill number ${saved.billNumber}.`
          : `Bill ${saved.status} (${saved.customerName || 'Draft'}).`,
        userEmail
      )
    );

    return saved;
  }

  // Local device mode with atomic-style counter update
  const currentBills = localStore.getBills();
  let currentCounter = Math.max(baseStart - 1, localStore.getCounter());
  for (const b of currentBills) {
    if (b.billSequence && b.billSequence > currentCounter) {
      currentCounter = b.billSequence;
    }
  }

  let finalBillNumber = bill.billNumber.trim();
  let finalSequence = bill.billSequence;

  if (isNew && bill.status === 'issued') {
    if (!isBillNumberManual) {
      const nextSeq = currentCounter + 1;
      finalSequence = nextSeq;
      finalBillNumber = formatBillSequence(settings.billPrefix, nextSeq);
      localStore.setCounter(nextSeq);
    } else {
      const parsed = extractNumericSuffix(finalBillNumber);
      if (parsed && parsed > currentCounter) {
        finalSequence = parsed;
        localStore.setCounter(parsed);
      }
    }
  } else if (!isNew && isBillNumberManual) {
    const parsed = extractNumericSuffix(finalBillNumber);
    if (parsed && parsed > currentCounter) {
      finalSequence = parsed;
      localStore.setCounter(parsed);
    }
  }

  const saved: Bill = {
    ...bill,
    id: billId,
    billNumber: finalBillNumber,
    billSequence: finalSequence,
    billNumberOverridden: isBillNumberManual,
    createdAt: isNew ? now : bill.createdAt || now,
    updatedAt: now,
  };

  const nextBills = isNew
    ? [saved, ...currentBills]
    : currentBills.map((b) => (b.id === saved.id ? saved : b));
  localStore.saveBills(sortBillsNewestFirst(nextBills));

  await appendAuditLog(
    createAuditEntry(
      saved.id,
      saved.billNumber,
      isNew ? (saved.status === 'issued' ? 'issued' : 'created') : 'edited',
      isBillNumberManual
        ? `Bill ${saved.status} with custom bill number ${saved.billNumber}.`
        : `Bill ${saved.status} (${saved.customerName || 'Draft'}).`,
      userEmail
    )
  );

  return saved;
}

export async function cancelBill(
  bill: Bill,
  reason: string,
  userEmail: string
): Promise<Bill> {
  const now = new Date().toISOString();
  const updated: Bill = {
    ...bill,
    status: 'cancelled',
    cancelledAt: now,
    cancelReason: reason.trim() || 'Cancelled by owner',
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'bills', bill.id),
      {
        status: 'cancelled',
        cancelledAt: now,
        cancelReason: updated.cancelReason,
        updatedAt: now,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  const current = localStore.getBills();
  localStore.saveBills(current.map((b) => (b.id === bill.id ? updated : b)));

  await appendAuditLog(
    createAuditEntry(
      bill.id,
      bill.billNumber,
      'cancelled',
      `Bill cancelled. Reason: ${updated.cancelReason}`,
      userEmail
    )
  );

  return updated;
}

export async function deleteDraftBill(bill: Bill): Promise<void> {
  if (bill.status !== 'draft') {
    throw new Error('Issued bills cannot be permanently deleted. Please cancel them instead so bill numbers are never reused.');
  }
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'bills', bill.id));
  }
  const current = localStore.getBills();
  localStore.saveBills(current.filter((b) => b.id !== bill.id));
}
