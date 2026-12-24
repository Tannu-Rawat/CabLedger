import {
  PlusCircle,
  ReceiptText,
  IndianRupee,
  CalendarDays,
  Clock,
  ChevronRight,
  AlertCircle,
  ArrowRight,
  Download,
} from 'lucide-react';
import type { Bill, BusinessSettings, DashboardStats } from '../types';
import { formatDisplayDate, formatINR } from '../utils/formatCurrency';
import { BillStatusBadge, PaymentStatusBadge } from '../components/Common/StatusBadge';

interface DashboardProps {
  settings: BusinessSettings;
  bills: Bill[];
  stats: DashboardStats;
  loading: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onCreateBill: () => void;
  onViewAllBills: () => void;
  onOpenBill: (bill: Bill) => void;
}

export function Dashboard({
  settings,
  bills,
  stats,
  loading,
  canInstallPwa,
  onInstallPwa,
  onCreateBill,
  onViewAllBills,
  onOpenBill,
}: DashboardProps) {
  const recentBills = bills.slice(0, 5);
  const draftCount = bills.filter((b) => b.status === 'draft').length;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Compact Business Welcome + Primary CTA */}
      <section className="rounded-2xl bg-[#0f2744] p-4 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-200">
              {settings.businessCategory}
            </p>
            <h2 className="mt-0.5 truncate font-display text-xl font-extrabold tracking-tight">
              {settings.businessName}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Default Rate: <strong className="text-white">{formatINR(settings.defaultRatePerKm)}/km</strong>
              {draftCount > 0 && ` • ${draftCount} draft${draftCount > 1 ? 's' : ''}`}
            </p>
          </div>
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white active:bg-white/25"
            >
              <Download className="h-3.5 w-3.5" />
              Install
            </button>
          )}
        </div>

        <button
          type="button"
          id="btn-dashboard-create-bill"
          onClick={onCreateBill}
          className="touch-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-4 text-[15px] font-bold text-white shadow-sm active:bg-[#1d4ed8]"
        >
          <PlusCircle className="h-5 w-5" />
          Create New Bill
        </button>
      </section>

      {/* Summary Stats Grid (2x2 clean mobile layout) */}
      <section aria-label="Billing summary" className="grid grid-cols-2 gap-3">
        <div className="card-surface p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563eb]">
              <ReceiptText className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold">Total Bills</span>
          </div>
          <p className="mt-2.5 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? '—' : stats.totalBills}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Issued invoices</p>
        </div>

        <div className="card-surface p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#15803d]">
              <IndianRupee className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold">Total Billed</span>
          </div>
          <p className="mt-2.5 truncate font-display text-xl font-extrabold text-slate-900 tabular-nums">
            {loading ? '—' : formatINR(stats.totalAmount)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">All issued bills</p>
        </div>

        <div className="card-surface p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0f2744]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold">This Month</span>
          </div>
          <p className="mt-2.5 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? '—' : stats.monthBills}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums">
            {formatINR(stats.monthAmount)}
          </p>
        </div>

        <div className="card-surface p-3.5">
          <div className="flex items-center gap-2 text-slate-500">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold">Today&apos;s Bills</span>
          </div>
          <p className="mt-2.5 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? '—' : stats.todayBills}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums">
            {formatINR(stats.todayAmount)}
          </p>
        </div>
      </section>

      {/* Pending Balance Strip (only when applicable) */}
      {stats.unpaidAmount > 0 && (
        <button
          type="button"
          onClick={onViewAllBills}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left active:bg-amber-100"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-700" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-900">Pending Balance Due</p>
              <p className="truncate text-sm font-extrabold text-amber-800 tabular-nums">
                {formatINR(stats.unpaidAmount)}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-amber-700" />
        </button>
      )}

      {/* Recent Bills Section */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display text-base font-bold text-slate-900">Recent Bills</h3>
          <button
            type="button"
            onClick={onViewAllBills}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-[#2563eb] active:bg-blue-50"
          >
            View All Bills
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="card-surface p-6 text-center text-sm text-slate-500">
            Loading your bills...
          </div>
        ) : recentBills.length === 0 ? (
          <div className="card-surface px-5 py-8 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ReceiptText className="h-6 w-6" />
            </div>
            <h4 className="font-display text-base font-bold text-slate-900">No bills yet</h4>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">
              Tap &ldquo;Create New Bill&rdquo; to generate your first taxi invoice and share it on
              WhatsApp.
            </p>
            <button
              type="button"
              onClick={onCreateBill}
              className="touch-btn mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f2744] px-5 text-sm font-bold text-white active:bg-[#16375f]"
            >
              <PlusCircle className="h-4 w-4" />
              Create First Bill
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentBills.map((bill) => (
              <button
                key={bill.id}
                type="button"
                onClick={() => onOpenBill(bill)}
                className="card-surface flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors active:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#0f2744]">{bill.billNumber}</span>
                    <BillStatusBadge status={bill.status} />
                    <PaymentStatusBadge status={bill.payment.paymentStatus} />
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-slate-900">
                    {bill.customerName || 'Walk-in Customer'}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {formatDisplayDate(bill.billDate)}
                    {bill.vehicleRegNumber ? ` • ${bill.vehicleRegNumber}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-display text-base font-extrabold text-slate-900 tabular-nums">
                    {formatINR(bill.fare.grandTotal)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
