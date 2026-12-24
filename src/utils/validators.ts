import type { Bill, BillDraftForm } from '../types';
import { calculateFare, calculateTotalKm } from './calculations';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateBillForm(
  form: BillDraftForm,
  existingBills: Bill[],
  mode: 'draft' | 'issue'
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!form.billNumber.trim()) {
    errors.billNumber = 'Bill number is required.';
  } else {
    const normalized = form.billNumber.trim().toUpperCase();
    const duplicate = existingBills.find(
      (b) => b.id !== form.id && b.billNumber.trim().toUpperCase() === normalized
    );
    if (duplicate) {
      errors.billNumber = `Bill number "${form.billNumber.trim()}" already exists.`;
    }
  }

  if (mode === 'issue') {
    if (!form.customerName.trim()) {
      errors.customerName = 'Customer name is required to issue a bill.';
    }
    if (!form.billDate) {
      errors.billDate = 'Bill date is required.';
    }
    if (!form.vehicleRegNumber.trim()) {
      errors.vehicleRegNumber = 'Vehicle registration number is required.';
    }
  }

  if (form.customerMobile.trim()) {
    const digits = form.customerMobile.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      errors.customerMobile = 'Enter a valid 10-digit mobile number.';
    }
  }

  const kmResult = calculateTotalKm(
    form.startingKm,
    form.endingKm,
    form.totalKm,
    form.isTotalKmManual
  );
  if (kmResult.error) {
    errors.totalKm = kmResult.error;
  } else if (mode === 'issue' && kmResult.totalKm < 0) {
    errors.totalKm = 'Total KM cannot be negative.';
  }

  const numericChecks: Array<[keyof BillDraftForm, string]> = [
    ['ratePerKm', 'Rate per KM'],
    ['driverAllowance', 'Driver allowance'],
    ['tollCharges', 'Toll charges'],
    ['parkingCharges', 'Parking charges'],
    ['stateTax', 'State tax'],
    ['otherCharges', 'Other charges'],
    ['discount', 'Discount'],
  ];

  for (const [key, label] of numericChecks) {
    const raw = String(form[key] ?? '').trim();
    if (raw !== '') {
      const val = Number(raw);
      if (!Number.isFinite(val) || val < 0) {
        errors[key] = `${label} cannot be negative.`;
      }
    }
  }

  const fare = calculateFare(form, kmResult.totalKm);
  if (fare.discount > fare.subtotal) {
    errors.discount = 'Discount cannot exceed the subtotal.';
  }

  if (form.paymentStatus === 'Partially Paid' || form.paymentStatus === 'Paid') {
    const recRaw = form.amountReceived.trim();
    if (recRaw !== '') {
      const rec = Number(recRaw);
      if (!Number.isFinite(rec) || rec < 0) {
        errors.amountReceived = 'Amount received cannot be negative.';
      } else if (rec > fare.grandTotal) {
        errors.amountReceived = 'Amount received cannot exceed the grand total.';
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function normalizeIndianPhoneForWhatsApp(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}
