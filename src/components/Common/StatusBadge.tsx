import type { BillStatus, PaymentStatus } from '../../types';

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    Paid: 'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]',
    'Partially Paid': 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]',
    Unpaid: 'bg-[#fef2f2] text-[#dc2626] border-[#fecaca]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-4 tracking-tight ${styles[status] || styles.Unpaid}`}
    >
      {status}
    </span>
  );
}

export function BillStatusBadge({ status }: { status: BillStatus }) {
  if (status === 'issued') return null;

  const styles =
    status === 'cancelled'
      ? 'bg-slate-200 text-slate-700 border-slate-300'
      : 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]';

  const label = status === 'cancelled' ? 'Cancelled' : 'Draft';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-4 tracking-tight ${styles}`}
    >
      {label}
    </span>
  );
}
