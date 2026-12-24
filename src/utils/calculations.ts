import type {
  Bill,
  BillDraftForm,
  DashboardStats,
  FareDetails,
  PaymentDetails,
  PaymentStatus,
} from '../types';
import { amountToIndianWords } from './amountToWords';
import { getTodayISO } from './formatCurrency';

export function parseNonNegativeNumber(raw: string): number {
  if (!raw || raw.trim() === '') return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export function parseOptionalNumber(raw: string): number | null {
  if (!raw || raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

export function calculateTotalKm(
  startingKmRaw: string,
  endingKmRaw: string,
  manualTotalKmRaw: string,
  isManual: boolean
): { totalKm: number; error: string | null } {
  if (isManual) {
    const val = parseNonNegativeNumber(manualTotalKmRaw);
    if (manualTotalKmRaw.trim() !== '' && Number(manualTotalKmRaw) < 0) {
      return { totalKm: 0, error: 'Total KM cannot be negative.' };
    }
    return { totalKm: val, error: null };
  }

  const start = parseOptionalNumber(startingKmRaw);
  const end = parseOptionalNumber(endingKmRaw);

  if (start !== null && end !== null) {
    if (end < start) {
      return { totalKm: 0, error: 'Ending KM must be greater than or equal to Starting KM.' };
    }
    const diff = Math.round((end - start) * 100) / 100;
    return { totalKm: diff, error: null };
  }

  // Fallback to manual field if odometer pair is incomplete
  return { totalKm: parseNonNegativeNumber(manualTotalKmRaw), error: null };
}

export function calculateFare(form: Pick<
  BillDraftForm,
  | 'ratePerKm'
  | 'driverAllowance'
  | 'tollCharges'
  | 'parkingCharges'
  | 'stateTax'
  | 'otherCharges'
  | 'discount'
>, totalKm: number): FareDetails {
  const ratePerKm = parseNonNegativeNumber(form.ratePerKm);
  const driverAllowance = parseNonNegativeNumber(form.driverAllowance);
  const tollCharges = parseNonNegativeNumber(form.tollCharges);
  const parkingCharges = parseNonNegativeNumber(form.parkingCharges);
  const stateTax = parseNonNegativeNumber(form.stateTax);
  const otherCharges = parseNonNegativeNumber(form.otherCharges);
  const discount = parseNonNegativeNumber(form.discount);

  const travelCharges = Math.round(totalKm * ratePerKm * 100) / 100;
  const subtotal =
    Math.round(
      (travelCharges + driverAllowance + tollCharges + parkingCharges + stateTax + otherCharges) *
        100
    ) / 100;
  const grandTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);

  return {
    ratePerKm,
    travelCharges,
    driverAllowance,
    tollCharges,
    parkingCharges,
    stateTax,
    otherCharges,
    discount,
    subtotal,
    grandTotal,
  };
}

export function calculatePayment(
  grandTotal: number,
  paymentStatus: PaymentStatus,
  paymentMode: BillDraftForm['paymentMode'],
  amountReceivedRaw: string
): PaymentDetails {
  const entered = parseNonNegativeNumber(amountReceivedRaw);
  let amountReceived = entered;

  if (paymentStatus === 'Paid' && amountReceivedRaw.trim() === '') {
    amountReceived = grandTotal;
  } else if (paymentStatus === 'Unpaid') {
    amountReceived = 0;
  }

  const clampedReceived = Math.min(amountReceived, grandTotal);
  const balanceDue = Math.max(0, Math.round((grandTotal - clampedReceived) * 100) / 100);

  return {
    paymentStatus,
    paymentMode,
    amountReceived: Math.round(clampedReceived * 100) / 100,
    balanceDue,
  };
}

export function buildPreviewBillFromForm(form: BillDraftForm, existingId = 'preview'): Bill {
  const { totalKm } = calculateTotalKm(
    form.startingKm,
    form.endingKm,
    form.totalKm,
    form.isTotalKmManual
  );
  const fare = calculateFare(form, totalKm);
  const payment = calculatePayment(
    fare.grandTotal,
    form.paymentStatus,
    form.paymentMode,
    form.amountReceived
  );
  const now = new Date().toISOString();

  return {
    id: form.id || existingId,
    billNumber: form.billNumber.trim() || 'VEC-001',
    billNumberOverridden: form.isBillNumberManual,
    billDate: form.billDate || getTodayISO(),
    customerName: form.customerName.trim(),
    customerAddress: form.customerAddress.trim(),
    customerMobile: form.customerMobile.trim(),
    dutySlipNumber: form.dutySlipNumber.trim(),
    vehicleId: form.vehicleId || undefined,
    vehicleRegNumber: form.vehicleRegNumber.trim().toUpperCase(),
    vehicleType: form.vehicleType.trim(),
    coachNumber: form.coachNumber.trim(),
    driverName: form.driverName.trim(),
    trip: {
      startingLocation: form.startingLocation.trim(),
      destination: form.destination.trim(),
      journeyDate: form.journeyDate || form.billDate || getTodayISO(),
      startingKm: parseOptionalNumber(form.startingKm),
      endingKm: parseOptionalNumber(form.endingKm),
      totalKm,
      kmMode: form.isTotalKmManual ? 'manual' : 'auto',
    },
    fare,
    payment,
    amountInWords: amountToIndianWords(fare.grandTotal),
    remarks: form.remarks.trim(),
    specialInstructions: form.specialInstructions.trim(),
    thankYouMessage: form.thankYouMessage.trim(),
    status: form.status,
    createdAt: now,
    updatedAt: now,
  };
}

export function computeDashboardStats(bills: Bill[]): DashboardStats {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7); // YYYY-MM

  let totalBills = 0;
  let totalAmount = 0;
  let monthBills = 0;
  let monthAmount = 0;
  let todayBills = 0;
  let todayAmount = 0;
  let unpaidAmount = 0;

  for (const bill of bills) {
    if (bill.status !== 'issued') continue;
    const amt = bill.fare?.grandTotal || 0;
    totalBills += 1;
    totalAmount += amt;

    if (bill.billDate?.startsWith(currentMonth)) {
      monthBills += 1;
      monthAmount += amt;
    }

    if (bill.billDate === today) {
      todayBills += 1;
      todayAmount += amt;
    }

    if (bill.payment?.paymentStatus !== 'Paid') {
      unpaidAmount += bill.payment?.balanceDue ?? amt;
    }
  }

  return {
    totalBills,
    totalAmount: Math.round(totalAmount * 100) / 100,
    monthBills,
    monthAmount: Math.round(monthAmount * 100) / 100,
    todayBills,
    todayAmount: Math.round(todayAmount * 100) / 100,
    unpaidAmount: Math.round(unpaidAmount * 100) / 100,
  };
}
