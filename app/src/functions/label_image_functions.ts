// Logos and QR codes for labels (see label_image_interface.ts)

// Logos: PNG, JPEG or WebP, up to 2 MB (storage.rules checks the same)
export const LOGO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export const isLogoType = (contentType: string) => contentType in LOGO_TYPES;

// QR code images are this many pixels square: sharp at any label size
export const QR_SIZE_PX = 1024;

// What a QR code opens: the address as typed, with https:// added when it has no scheme ("lavafast.es" →
// "https://lavafast.es"), so phones open it as a website rather than showing text. Spaces are removed.
export function qrAddress(typed: string): string {
  const address = typed.trim().replace(/\s+/g, '');
  if (!address) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(address) ? address : `https://${address}`;
}

// The address shown in lists, without https:// and a trailing slash
export const shortAddress = (address: string) => address.replace(/^https?:\/\//i, '').replace(/\/$/, '');

// The longest address a QR code may hold here. Longer addresses make denser codes that are hard to scan at label size.
export const MAX_QR_ADDRESS = 120;

// An image's size in pixels (browser only)
export function imageSize(file: Blob): Promise<{ widthPx: number; heightPx: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ widthPx: img.naturalWidth, heightPx: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file isn’t an image the app can read.'));
    };
    img.src = url;
  });
}

// A canvas as a PNG, redrawn at a fixed size (the QR library scales its canvas by the screen's pixel density)
export function canvasToPng(source: HTMLCanvasElement, sizePx: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('This browser can’t make images.'));
  ctx.imageSmoothingEnabled = false; // Keep the squares' edges sharp
  ctx.drawImage(source, 0, 0, sizePx, sizePx);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Couldn’t make the image.'))), 'image/png'));
}
