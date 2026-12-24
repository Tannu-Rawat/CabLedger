import { useEffect, useState } from 'react';
import {
  Share2,
  Pencil,
  Ban,
  Trash2,
  Clock,
  Car,
  User,
  Route,
  IndianRupee,
} from 'lucide-react';
import type { AuditEntry, Bill, BusinessSettings } from '../types';
import { fetchAuditLogsForBill } from '../services/billService';
import {
  formatDateTimeShort,
  formatDisplayDate,
  formatINR,
  formatNumberIN,
} from '../utils/formatCurrency';
import { BillStatusBadge, PaymentStatusBadge } from '../components/Common/StatusBadge';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { InvoicePreviewModal } from '../components/Invoice/InvoicePreviewModal';

interface BillDetailsProps {
  bill: Bill;
  settings: BusinessSettings;
  onEdit: (bill: Bill) => void;
  onCancelBill: (bill: Bill, reason: string) => Promise<void>;
  onDeleteDraft: (bill: Bill) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function BillDetails({
  bill,
  settings,
  onEdit,
  onCancelBill,
  onDeleteDraft,
  onNotify,
}: BillDetailsProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);

  useEffect(() => {
    let active = true;
    fetchAuditLogsForBill(bill.id)
      .then((logs) => {
        if (active) setAuditLogs(logs);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [bill.id, bill.updatedAt]);

  const handleConfirmCancel = async (reason: string) => {
    setActionLoading(true);
    try {
      await onCancelBill(bill, reason);
      setCancelOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    setActionLoading(true);
    try {
      await onDeleteDraft(bill);
      setDeleteOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      {/* Top Summary Card */}
      <section className="card-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-display text-lg font-extrabold text-[#0f2744]">
                {bill.billNumber}
              </h2>
              <BillStatusBadge status={bill.status} />
              <PaymentStatusBadge status={bill.payment.paymentStatus} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Bill Date: <strong className="text-slate-700">{formatDisplayDate(bill.billDate)}</strong>
              {bill.billNumberOverridden && ' • Custom Bill No.'}
            </p>
          </div>
          <div className="text-right">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Grand Total
            </span>
            <span
              className={`font-display text-2xl font-extrabold tabular-nums ${
                bill.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-[#0f2744]'
              }`}
            >
              {formatINR(bill.fare.grandTotal)}
            </span>
          </div>
        </div>

        <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          {bill.amountInWords}
        </p>

        {bill.status === 'cancelled' && bill.cancelReason && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <strong>Cancelled:</strong> {bill.cancelReason}
          </div>
        )}

        {/* Primary Export / Share CTA */}
        <div className="mt-4 grid grid-cols-1 gap-2.5">
          <button
            type="button"
            id="btn-details-preview-share"
            onClick={() => setPreviewOpen(true)}
            className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#15803d] px-4 text-sm font-bold text-white shadow-sm active:bg-[#166534]"
          >
            <Share2 className="h-4 w-4" />
            Preview, Download Image &amp; Share on WhatsApp
          </button>
        </div>
      </section>

      {/* Customer & Vehicle Details */}
      <section className="card-surface p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <User className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
          <div className="text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Customer</p>
            <p className="font-bold text-slate-900">{bill.customerName || 'Walk-in Customer'}</p>
            {bill.customerMobile && <p className="text-xs text-slate-600">{bill.customerMobile}</p>}
            {bill.customerAddress && (
              <p className="mt-0.5 text-xs text-slate-600">{bill.customerAddress}</p>
            )}
            {bill.dutySlipNumber && (
              <p className="mt-0.5 text-xs text-slate-600">Duty Slip: {bill.dutySlipNumber}</p>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 flex items-start gap-2.5">
          <Car className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
          <div className="text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Vehicle</p>
            <p className="font-bold text-slate-900 tracking-wide">
              {bill.vehicleRegNumber || '—'}
            </p>
            {(bill.vehicleType || bill.coachNumber) && (
              <p className="text-xs text-slate-600">
                {[bill.vehicleType, bill.coachNumber ? `Coach ${bill.coachNumber}` : '']
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            )}
            {bill.driverName && (
              <p className="text-xs text-slate-600">Driver: {bill.driverName}</p>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 flex items-start gap-2.5">
          <Route className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
          <div className="text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Trip</p>
            <p className="font-bold text-slate-900">
              {formatNumberIN(bill.trip.totalKm)} km{' '}
              <span className="font-normal text-slate-500">
                on {formatDisplayDate(bill.trip.journeyDate || bill.billDate)}
              </span>
            </p>
            {(bill.trip.startingLocation || bill.trip.destination) && (
              <p className="text-xs text-slate-600">
                {bill.trip.startingLocation || 'Origin'} → {bill.trip.destination || 'Destination'}
              </p>
            )}
            {bill.trip.startingKm !== null && bill.trip.endingKm !== null && (
              <p className="text-xs text-slate-500">
                Odometer: {formatNumberIN(bill.trip.startingKm)} →{' '}
                {formatNumberIN(bill.trip.endingKm)} km
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Fare Breakdown */}
      <section className="card-surface p-4 space-y-2">
        <div className="flex items-center gap-2 pb-1">
          <IndianRupee className="h-4 w-4 text-[#15803d]" />
          <h3 className="font-display text-sm font-bold text-slate-900">Fare Breakdown</h3>
        </div>
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-700">
            <span>
              Travel ({formatNumberIN(bill.trip.totalKm)} km × {formatINR(bill.fare.ratePerKm)})
            </span>
            <span className="font-semibold tabular-nums">{formatINR(bill.fare.travelCharges)}</span>
          </div>
          {bill.fare.driverAllowance > 0 && (
            <div className="flex justify-between text-slate-700">
              <span>Driver Allowance</span>
              <span className="font-semibold tabular-nums">
                {formatINR(bill.fare.driverAllowance)}
              </span>
            </div>
          )}
          {bill.fare.tollCharges > 0 && (
            <div className="flex justify-between text-slate-700">
              <span>Toll Charges</span>
              <span className="font-semibold tabular-nums">{formatINR(bill.fare.tollCharges)}</span>
            </div>
          )}
          {bill.fare.parkingCharges > 0 && (
            <div className="flex justify-between text-slate-700">
              <span>Parking Charges</span>
              <span className="font-semibold tabular-nums">
                {formatINR(bill.fare.parkingCharges)}
              </span>
            </div>
          )}
          {bill.fare.stateTax > 0 && (
            <div className="flex justify-between text-slate-700">
              <span>State Tax / Permit</span>
              <span className="font-semibold tabular-nums">{formatINR(bill.fare.stateTax)}</span>
            </div>
          )}
          {bill.fare.otherCharges > 0 && (
            <div className="flex justify-between text-slate-700">
              <span>Other Charges</span>
              <span className="font-semibold tabular-nums">
                {formatINR(bill.fare.otherCharges)}
              </span>
            </div>
          )}
          {bill.fare.discount > 0 && (
            <div className="flex justify-between text-[#15803d]">
              <span>Discount</span>
              <span className="font-semibold tabular-nums">-{formatINR(bill.fare.discount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#0f2744]">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatINR(bill.fare.grandTotal)}</span>
          </div>
          <div className="flex justify-between pt-1 text-xs text-slate-600">
            <span>
              Paid{bill.payment.paymentMode ? ` (${bill.payment.paymentMode})` : ''}:{' '}
              <strong className="text-slate-900">{formatINR(bill.payment.amountReceived)}</strong>
            </span>
            <span>
              Balance:{' '}
              <strong
                className={bill.payment.balanceDue > 0 ? 'text-red-600' : 'text-[#15803d]'}
              >
                {formatINR(bill.payment.balanceDue)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Management Actions */}
      {bill.status !== 'cancelled' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onEdit(bill)}
            className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0f2744] active:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit Bill
          </button>

          {bill.status === 'draft' ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 active:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              Delete Draft
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 active:bg-red-100"
            >
              <Ban className="h-4 w-4" />
              Cancel Bill
            </button>
          )}
        </div>
      )}

      {/* Audit Trail */}
      {auditLogs.length > 0 && (
        <section className="card-surface p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" />
            <h3 className="font-display text-sm font-bold text-slate-900">Activity &amp; Audit Log</h3>
          </div>
          <ul className="space-y-2 border-l-2 border-slate-200 pl-3">
            {auditLogs.map((log) => (
              <li key={log.id} className="text-xs">
                <p className="font-semibold text-slate-800">{log.note}</p>
                <p className="text-[11px] text-slate-500">
                  {formatDateTimeShort(log.timestamp)} • {log.userEmail}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <InvoicePreviewModal
        open={previewOpen}
        bill={bill}
        settings={settings}
        onClose={() => setPreviewOpen(false)}
        onNotify={onNotify}
      />

      <ConfirmModal
        open={cancelOpen}
        title={`Cancel ${bill.billNumber}?`}
        description="This bill will be marked as Cancelled and its number will never be reused. This action is recorded in the audit log."
        confirmLabel="Confirm Cancel"
        destructive
        showReasonInput
        loading={actionLoading}
        onConfirm={handleConfirmCancel}
        onClose={() => setCancelOpen(false)}
      />

      <ConfirmModal
        open={deleteOpen}
        title={`Delete Draft ${bill.billNumber}?`}
        description="This draft has not been issued yet and will be permanently removed."
        confirmLabel="Delete Draft"
        cancelLabel="Keep Draft"
        destructive
        loading={actionLoading}
        onConfirm={handleConfirmDeleteDraft}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
