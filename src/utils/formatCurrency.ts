import type { ImageFormat } from '../types';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return inrFormatter.format(safe);
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return numberFormatter.format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeShort(isoTimestamp: string): string {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBillSequence(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || 'VEC').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'VEC';
  return `${cleanPrefix}-${String(Math.max(1, Math.floor(seq))).padStart(3, '0')}`;
}

export function buildInvoiceFilename(
  billNumber: string,
  billDate: string,
  format: ImageFormat = 'png'
): string {
  const safeNum = (billNumber || 'DRAFT')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
  const numericOnly = safeNum.replace(/^[A-Z]+[-_]+/, '');
  const label = numericOnly ? `VEC_BILL_${numericOnly}` : `VEC_BILL_${safeNum}`;
  const safeDate = (billDate || getTodayISO()).replace(/[^0-9-]/g, '');
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  return `${label}_${safeDate}.${ext}`;
}
