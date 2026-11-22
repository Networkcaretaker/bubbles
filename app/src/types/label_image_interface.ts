import type { CreatedBy, Timestamp } from './shared_interface';

// Images that label designs can show on the left (James, 2026-11-19). Each kind has its own section in Setup and its
// own collection; the image file is in Firebase Storage (rules: storage.rules).

// An image file in Storage. Every new image gets a new path, so a file never changes once saved.
export interface StoredImage {
  path: string; // e.g. "logos/abc123-lq2x9.png"
  url: string; // Download URL (shown with <img>)
  widthPx: number;
  heightPx: number;
}

// An uploaded logo. Stored in 'logos'.
export interface Logo {
  id: string;
  name: string;
  image: StoredImage;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}

// A QR code made in the app from an address (e.g. lavafast.es), saved as a PNG. Stored in 'qr-codes'.
// Not linked to anything in the app (the app has no public pages).
export interface QrCode {
  id: string;
  name: string;
  address: string; // What the code opens, e.g. "https://lavafast.es"
  image: StoredImage;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
