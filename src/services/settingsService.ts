import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { BusinessSettings, Vehicle } from '../types';
import { db, isFirebaseConfigured } from './firebase';
import { DEFAULT_BUSINESS_SETTINGS, localStore } from './localStore';

const SETTINGS_DOC = 'default';

export async function fetchBusinessSettings(): Promise<BusinessSettings> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'businessSettings', SETTINGS_DOC));
      if (snap.exists()) {
        const data = snap.data() as Partial<BusinessSettings>;
        const merged = { ...DEFAULT_BUSINESS_SETTINGS, ...data };
        localStore.saveSettings(merged);
        return merged;
      }
      return DEFAULT_BUSINESS_SETTINGS;
    } catch {
      return localStore.getSettings();
    }
  }
  return localStore.getSettings();
}

export async function saveBusinessSettings(settings: BusinessSettings): Promise<BusinessSettings> {
  const clean: BusinessSettings = {
    ...DEFAULT_BUSINESS_SETTINGS,
    ...settings,
    businessName: settings.businessName.trim() || 'VIKRAM EASY CABS',
    businessCategory: settings.businessCategory.trim() || 'TAXI TOURIST SERVICE',
    billPrefix: (settings.billPrefix.trim() || 'VEC').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'VEC',
    defaultRatePerKm: Math.max(0, Number(settings.defaultRatePerKm) || 0),
    defaultDriverAllowance: Math.max(0, Number(settings.defaultDriverAllowance) || 0),
    startingBillNumber: Math.max(1, Math.floor(Number(settings.startingBillNumber) || 1)),
    currency: 'INR',
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'businessSettings', SETTINGS_DOC),
      {
        ...clean,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
  return localStore.saveSettings(clean);
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'vehicles'), orderBy('registrationNumber', 'asc'));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }));
      localStore.saveVehicles(list);
      return list;
    } catch {
      return localStore.getVehicles();
    }
  }
  return localStore.getVehicles().sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber));
}

export async function upsertVehicle(input: {
  id?: string;
  registrationNumber: string;
  vehicleType: string;
  coachNumber: string;
  defaultDriverName: string;
}): Promise<Vehicle> {
  const reg = input.registrationNumber.trim().toUpperCase();
  if (!reg || reg.length < 3) {
    throw new Error('Enter a valid vehicle registration number.');
  }

  const now = new Date().toISOString();
  const id = input.id || `veh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const existingList = await fetchVehicles();
  const existing = existingList.find((v) => v.id === id);

  const vehicle: Vehicle = {
    id,
    registrationNumber: reg,
    vehicleType: input.vehicleType.trim(),
    coachNumber: input.coachNumber.trim(),
    defaultDriverName: input.defaultDriverName.trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'vehicles', id),
      {
        ...vehicle,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  const next = existingList.some((v) => v.id === id)
    ? existingList.map((v) => (v.id === id ? vehicle : v))
    : [...existingList, vehicle];
  localStore.saveVehicles(next);
  return vehicle;
}

export async function deleteVehicle(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'vehicles', id));
  }
  const current = localStore.getVehicles();
  localStore.saveVehicles(current.filter((v) => v.id !== id));
}
