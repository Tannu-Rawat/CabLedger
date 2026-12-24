import { toBlob } from 'html-to-image';
import type { ImageFormat } from '../types';
import { buildInvoiceFilename } from '../utils/formatCurrency';
import { normalizeIndianPhoneForWhatsApp } from '../utils/validators';

export const DEFAULT_WHATSAPP_MESSAGE =
  'Hello! Please find attached your taxi bill from Vikram Easy Cabs. Thank you for travelling with us.';

export interface GeneratedInvoiceImage {
  blob: Blob;
  file: File;
  filename: string;
  dataUrl: string;
  format: ImageFormat;
}

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 1500);
        })
    )
  );
}

/**
 * Temporarily converts already-loaded images inside the capture node to inline
 * PNG data URLs via canvas so html-to-image never performs extra network fetches
 * (guarantees crisp logos even offline or under strict proxy/CORS policies).
 */
function inlineLoadedImages(element: HTMLElement): () => void {
  const restoreFns: Array<() => void> = [];
  const images = Array.from(element.querySelectorAll('img'));

  for (const img of images) {
    const src = img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) continue;
    if (!img.complete || img.naturalWidth === 0) continue;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      const prevSrc = src;
      img.setAttribute('src', dataUrl);
      restoreFns.push(() => img.setAttribute('src', prevSrc));
    } catch {
      // Ignore tainted cross-origin images
    }
  }

  return () => {
    for (const restore of restoreFns) {
      restore();
    }
  };
}

/**
 * Generates a high-resolution PNG or JPG image from the dedicated invoice DOM element.
 * Forces white background and fixed invoice width so output stays sharp regardless of screen width.
 */
export async function generateInvoiceImage(
  element: HTMLElement,
  billNumber: string,
  billDate: string,
  format: ImageFormat = 'png',
  pixelRatio = 2.5
): Promise<GeneratedInvoiceImage> {
  await waitForImages(element);
  if (document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => undefined),
      new Promise<void>((r) => setTimeout(r, 800)),
    ]);
  }

  const restoreImages = inlineLoadedImages(element);
  const filename = buildInvoiceFilename(billNumber, billDate, format);
  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

  const baseOptions = {
    backgroundColor: '#ffffff',
    pixelRatio,
    cacheBust: false,
    type: mimeType,
    quality: format === 'jpeg' ? 0.94 : 1,
    width: element.scrollWidth || 540,
    height: element.scrollHeight,
    style: {
      margin: '0',
      transform: 'none',
      boxShadow: 'none',
    },
  };

  try {
    let blob: Blob | null = null;
    try {
      blob = await toBlob(element, { ...baseOptions, skipFonts: true });
    } catch {
      blob = await toBlob(element, {
        ...baseOptions,
        skipFonts: true,
        pixelRatio: 2,
      });
    }
    if (!blob) {
      throw new Error('Could not generate invoice image. Please try again.');
    }

    const file = new File([blob], filename, { type: mimeType });
    const dataUrl = URL.createObjectURL(blob);

    return {
      blob,
      file,
      filename,
      dataUrl,
      format,
    };
  } finally {
    restoreImages();
  }
}

export function downloadInvoiceBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizeIndianPhoneForWhatsApp(phone);
  const text = encodeURIComponent(message || DEFAULT_WHATSAPP_MESSAGE);
  return normalized ? `https://wa.me/${normalized}?text=${text}` : `https://wa.me/?text=${text}`;
}

export type ShareOutcome = 'shared' | 'cancelled' | 'fallback_downloaded';

export function canShareFilesNatively(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Attempts native Android/Web Share with the invoice image file.
 * Falls back cleanly to downloading the image and returning 'fallback_downloaded'
 * so the caller can guide the owner to attach it in WhatsApp.
 */
export async function shareInvoiceImage(
  image: GeneratedInvoiceImage,
  customerMobile: string,
  message: string
): Promise<{ outcome: ShareOutcome; whatsappUrl: string }> {
  const whatsappUrl = buildWhatsAppLink(customerMobile, message);

  if (canShareFilesNatively(image.file)) {
    try {
      await navigator.share({
        title: `Invoice ${image.filename}`,
        text: message || DEFAULT_WHATSAPP_MESSAGE,
        files: [image.file],
      });
      return { outcome: 'shared', whatsappUrl };
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') {
        return { outcome: 'cancelled', whatsappUrl };
      }
      // Fall through to download fallback if share failed unexpectedly
    }
  }

  downloadInvoiceBlob(image.blob, image.filename);
  return { outcome: 'fallback_downloaded', whatsappUrl };
}
