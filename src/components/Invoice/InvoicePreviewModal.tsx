import { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Share2,
  Loader2,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import type { Bill, BusinessSettings, ImageFormat } from '../../types';
import {
  DEFAULT_WHATSAPP_MESSAGE,
  buildWhatsAppLink,
  downloadInvoiceBlob,
  generateInvoiceImage,
  shareInvoiceImage,
  type GeneratedInvoiceImage,
} from '../../services/imageService';
import { InvoiceTemplate } from './InvoiceTemplate';

interface InvoicePreviewModalProps {
  open: boolean;
  bill: Bill;
  settings: BusinessSettings;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function InvoicePreviewModal({
  open,
  bill,
  settings,
  onClose,
  onNotify,
}: InvoicePreviewModalProps) {
  const captureRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);

  const [format, setFormat] = useState<ImageFormat>('png');
  const [scale, setScale] = useState(0.65);
  const [invoiceHeight, setInvoiceHeight] = useState(680);
  const [whatsappPhone, setWhatsappPhone] = useState(bill.customerMobile || '');
  const [message, setMessage] = useState(DEFAULT_WHATSAPP_MESSAGE);
  const [busy, setBusy] = useState<'download' | 'share' | 'regen' | null>(null);
  const [lastImage, setLastImage] = useState<GeneratedInvoiceImage | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const updateMetrics = () => {
      const containerW = previewWrapRef.current?.clientWidth || window.innerWidth - 32;
      const next = Math.min(1, Math.max(0.55, (containerW - 4) / 540));
      setScale(next);
      if (captureRef.current) {
        setInvoiceHeight(captureRef.current.scrollHeight || 680);
      }
    };
    const raf = window.requestAnimationFrame(updateMetrics);
    window.addEventListener('resize', updateMetrics);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && captureRef.current) {
      observer = new ResizeObserver(updateMetrics);
      observer.observe(captureRef.current);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateMetrics);
      observer?.disconnect();
    };
  }, [open, bill]);

  useEffect(() => {
    return () => {
      if (lastImage?.dataUrl) {
        URL.revokeObjectURL(lastImage.dataUrl);
      }
    };
  }, [lastImage]);

  if (!open) return null;

  const ensureImage = async (forceNew = false): Promise<GeneratedInvoiceImage> => {
    if (!forceNew && lastImage && lastImage.format === format) {
      return lastImage;
    }
    if (!captureRef.current) {
      throw new Error('Invoice template is not ready yet.');
    }
    const generated = await generateInvoiceImage(
      captureRef.current,
      bill.billNumber,
      bill.billDate,
      format,
      2.5
    );
    if (lastImage?.dataUrl) URL.revokeObjectURL(lastImage.dataUrl);
    setLastImage(generated);
    return generated;
  };

  const handleDownload = async () => {
    if (busy) return;
    setBusy('download');
    try {
      const img = await ensureImage(true);
      downloadInvoiceBlob(img.blob, img.filename);
      onNotify('success', `Downloaded ${img.filename}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate image.');
    } finally {
      setBusy(null);
    }
  };

  const handleShareWhatsApp = async () => {
    if (busy) return;
    setBusy('share');
    setFallbackUrl(null);
    setShareNote(null);
    try {
      const img = await ensureImage(true);
      const result = await shareInvoiceImage(img, whatsappPhone, message);
      if (result.outcome === 'shared') {
        setShareNote('Share sheet closed. Please confirm inside WhatsApp that the image was sent.');
        onNotify('success', 'Opened share menu with invoice image.');
      } else if (result.outcome === 'cancelled') {
        onNotify('info', 'Sharing cancelled. You can tap Download Image or retry.');
      } else {
        setFallbackUrl(result.whatsappUrl);
        setShareNote(
          `Image (${img.filename}) downloaded! Your browser does not support direct file sharing. Tap "Open WhatsApp" below and attach the downloaded image.`
        );
        onNotify('info', `Downloaded ${img.filename}. Now attach it in WhatsApp.`);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not share invoice.');
    } finally {
      setBusy(null);
    }
  };

  const handleRegenerate = async () => {
    if (busy) return;
    setBusy('regen');
    try {
      await ensureImage(true);
      onNotify('success', 'Invoice image refreshed at high resolution.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to refresh image.');
    } finally {
      setBusy(null);
    }
  };

  const directWaUrl = buildWhatsAppLink(whatsappPhone, message);
  const scaledHeight = Math.round(invoiceHeight * scale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Invoice preview and export"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900"
    >
      {/* Top Bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between bg-[#0f2744] px-4 py-3 text-white shadow safe-top">
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-bold">
            Invoice Preview • {bill.billNumber}
          </h2>
          <p className="text-[11px] text-blue-200">Sharp 2.5x image ready to save or share</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white active:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Preview & Share Controls */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mx-auto max-w-xl space-y-4">
          {/* Format Toggle & Refresh */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white p-2.5 shadow-sm">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(['png', 'jpeg'] as ImageFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setFormat(fmt);
                    setLastImage(null);
                  }}
                  className={`min-h-[38px] rounded-lg px-4 text-xs font-bold uppercase tracking-wide transition-colors ${
                    format === fmt
                      ? 'bg-[#0f2744] text-white shadow-sm'
                      : 'text-slate-600 active:bg-slate-200'
                  }`}
                >
                  {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={busy !== null}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 active:bg-slate-100 disabled:opacity-50"
            >
              {busy === 'regen' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Refresh
            </button>
          </div>

          {/* Scaled Live Invoice Preview */}
          <div
            ref={previewWrapRef}
            className="overflow-hidden rounded-2xl bg-white p-1.5 shadow-lg flex justify-center"
          >
            <div
              style={{
                width: `${Math.round(540 * scale)}px`,
                height: `${scaledHeight}px`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                  width: '540px',
                }}
              >
                <InvoiceTemplate bill={bill} settings={settings} />
              </div>
            </div>
          </div>

          {/* Share Note / Fallback Banner */}
          {shareNote && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-sm text-[#0f2744] space-y-2.5">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
                <p className="text-xs leading-relaxed font-medium">{shareNote}</p>
              </div>
              {fallbackUrl && (
                <a
                  href={fallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#15803d] px-4 text-sm font-bold text-white active:bg-[#166534]"
                >
                  <MessageCircle className="h-5 w-5" />
                  Open WhatsApp Chat
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          )}

          {/* Customer WhatsApp Number & Message */}
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              WhatsApp Share Details
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Customer Mobile Number (optional)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="e.g., 9876543210"
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Message Text
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="input-field resize-none"
              />
            </div>
            <a
              href={directWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb] hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open WhatsApp with message only
            </a>
          </div>
        </div>
      </div>

      {/* Offscreen Full-Size Capture Target */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '0',
          pointerEvents: 'none',
          zIndex: -1,
          backgroundColor: '#ffffff',
        }}
      >
        <InvoiceTemplate ref={captureRef} bill={bill} settings={settings} />
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="border-t border-slate-200 bg-white px-3 py-3 shadow-2xl safe-bottom">
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
          <button
            type="button"
            id="btn-download-invoice"
            onClick={handleDownload}
            disabled={busy !== null}
            className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0f2744] bg-white px-3 text-sm font-bold text-[#0f2744] active:bg-slate-50 disabled:opacity-60"
          >
            {busy === 'download' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Download {format === 'jpeg' ? 'JPG' : 'PNG'}
          </button>

          <button
            type="button"
            id="btn-share-whatsapp"
            onClick={handleShareWhatsApp}
            disabled={busy !== null}
            className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803d] px-3 text-sm font-bold text-white shadow-sm active:bg-[#166534] disabled:opacity-60"
          >
            {busy === 'share' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            Share on WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}
