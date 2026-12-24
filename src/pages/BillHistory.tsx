import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronRight,
  ReceiptText,
  Download,
} from 'lucide-react';
import type { Bill, PaymentStatus } from '../types';
import { formatDisplayDate, formatINR } from '../utils/formatCurrency';
import { BillStatusBadge, PaymentStatusBadge } from '../components/Common/StatusBadge';

interface BillHistoryProps {
  bills: Bill[];
  loading: boolean;
  onOpenBill: (bill: Bill) => void;
  onQuickPreview: (bill: Bill) => void;
}

const PAGE_SIZE = 20;

export function BillHistory({ bills, loading, onOpenBill, onQuickPreview }: BillHistoryProps) {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Bill['status']>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((bill) => {
      if (q) {
        const hay = `${bill.billNumber} ${bill.customerName} ${bill.vehicleRegNumber} ${bill.customerMobile}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (paymentFilter !== 'ALL' && bill.payment.paymentStatus !== paymentFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && bill.status !== statusFilter) {
        return false;
      }
      if (dateFrom && bill.billDate < dateFrom) return false;
      if (dateTo && bill.billDate > dateTo) return false;
      return true;
    });
  }, [bills, search, paymentFilter, statusFilter, dateFrom, dateTo]);

  const activeFilterCount =
    (paymentFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const clearFilters = () => {
    setPaymentFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  const visibleBills = filtered.slice(0, visibleCount);
  const filteredTotal = useMemo(
    () =>
      filtered
        .filter((b) => b.status === 'issued')
        .reduce((sum, b) => sum + (b.fare.grandTotal || 0), 0),
    [filtered]
  );

  return (
    <div className="space-y-3.5 animate-fade-up">
      {/* Search + Filter Bar */}
      <div className="card-surface p-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="history-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Bill no., customer, or car no."
              className="input-field pl-9 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 active:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={`touch-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
              activeFilterCount > 0 || showFilters
                ? 'border-[#2563eb] bg-[#eff6ff] text-[#0f2744]'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        {/* Quick Payment Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(['ALL', 'Paid', 'Partially Paid', 'Unpaid'] as const).map((status) => {
            const active = paymentFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setPaymentFilter(status);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-[34px] shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0f2744] text-white'
                    : 'bg-slate-100 text-slate-600 active:bg-slate-200'
                }`}
              >
                {status === 'ALL' ? 'All Payments' : status}
              </button>
            );
          })}
        </div>

        {/* Expandable Date & Status Filters */}
        {showFilters && (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  From Date
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  To Date
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Bill Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Bill['status'])}
                className="input-field text-sm"
              >
                <option value="ALL">All Bills</option>
                <option value="issued">Issued Only</option>
                <option value="draft">Drafts Only</option>
                <option value="cancelled">Cancelled Only</option>
              </select>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-[#2563eb]"
              >
                Reset all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Results Summary Bar */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-600">
        <span>
          <strong className="text-slate-900">{filtered.length}</strong>{' '}
          {filtered.length === 1 ? 'bill' : 'bills'} found
        </span>
        {filtered.length > 0 && (
          <span className="tabular-nums">
            Issued Total: <strong className="text-[#0f2744]">{formatINR(filteredTotal)}</strong>
          </span>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Loading bill history...
        </div>
      ) : visibleBills.length === 0 ? (
        <div className="card-surface px-5 py-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <ReceiptText className="h-6 w-6" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            {bills.length === 0 ? 'No bills created yet' : 'No matching bills'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {bills.length === 0
              ? 'Your issued invoices and saved drafts will appear here.'
              : 'Try changing your search or clearing the active filters.'}
          </p>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="touch-btn mt-4 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleBills.map((bill) => (
            <div key={bill.id} className="card-surface overflow-hidden">
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => onOpenBill(bill)}
                  className="flex min-w-0 flex-1 items-center justify-between gap-2.5 p-3.5 text-left active:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#0f2744]">
                        {bill.billNumber}
                      </span>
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
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`font-display text-base font-extrabold tabular-nums ${
                        bill.status === 'cancelled'
                          ? 'text-slate-400 line-through'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatINR(bill.fare.grandTotal)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onQuickPreview(bill)}
                  aria-label={`Preview and download ${bill.billNumber}`}
                  title="Preview / Download Image"
                  className="flex w-12 shrink-0 items-center justify-center border-l border-slate-100 bg-slate-50/70 text-[#0f2744] active:bg-blue-50"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {filtered.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="touch-btn w-full rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0f2744] active:bg-slate-50"
            >
              Load More ({filtered.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
