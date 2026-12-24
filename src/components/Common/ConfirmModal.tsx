import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  showReasonInput?: boolean;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep Bill',
  destructive = false,
  loading = false,
  showReasonInput = false,
  reasonPlaceholder = 'Optional reason (e.g., trip cancelled, wrong customer)',
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const [reason, setReason] = useState('');

  if (!open) return null;

  const handleClose = () => {
    setReason('');
    onClose();
  };

  const handleConfirm = () => {
    const val = reason;
    setReason('');
    onConfirm(val);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-3 sm:items-center"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl animate-fade-up safe-bottom">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                destructive ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-modal-title" className="text-base font-bold text-slate-900">
                {title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {showReasonInput && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Reason for Audit Log
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              rows={2}
              className="input-field resize-none"
            />
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="touch-btn rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 active:bg-slate-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className={`touch-btn rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 ${
              destructive
                ? 'bg-red-600 active:bg-red-700'
                : 'bg-[#0f2744] active:bg-[#16375f]'
            }`}
          >
            {loading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
