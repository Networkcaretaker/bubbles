import type { CreatedBy, Timestamp } from './shared_interface';
import type { VendorComingBack, VendorGoingOut, VendorPaymentMethod } from './vendor_interface';
import type { Note } from './note_interface';
import type { BatchItemLine } from './batch_interface';

// to send → sent → checked. Back from vendor (James, 2026-12-14) goes straight from sent to checked, counting each item;
// while some are still with the vendor it stays sent. 'returned' is only on older records.
export type OutsourcingStatus = 'to-send' | 'sent' | 'returned' | 'checked';

// The vendor's invoice for the job (they invoice each job when it's done, and we pay straight away). Amounts in €,
// with IVA split out for the gestor (James, 2026-11-19). A photo of it comes with Phase 12.
export interface VendorInvoice {
  number: string;
  date: string; // "2026-11-21"
  base: number; // Before IVA
  ivaRate: number; // %, e.g. 21
  ivaAmount: number;
  total: number; // As on the invoice
  paidDate: string | null;
  paymentMethod: VendorPaymentMethod | null;
}

// An item line as it went out, with how many have come back so far
export type SentLine = BatchItemLine & { returned?: number };

// A batch or sub-batch sent to a vendor (e.g. a suit for dry cleaning, a carpet job). Stored in 'outsourcing'.
// One record per batch sent out (James, 2026-11-19). Sending it moves the batch to At vendor; checking it back in
// moves it on to Dried (to pack) or Ready to iron. The vendor's invoice and payment (Phase 7c) will sit on the record too.
export interface Outsourcing {
  id: string;
  batchId: string;
  workOrderId: string; // Copied from the batch, so lists can show and filter without loading it
  clientId: string;
  clientJobId: string;
  vendorId: string;
  serviceIds: string[]; // What the vendor does, e.g. Dry Cleaning (outsourced services)
  goingOut: VendorGoingOut | null; // From the vendor's usual arrangements, changeable
  comingBack: VendorComingBack | null;
  status: OutsourcingStatus;
  // The day it's planned to go out (James, 2026-12-07): today when sent straight away, or a later day, when the vendor
  // collects or we deliver. Until then the record is To send and the batch To vendor. Not set on older records.
  goingOutDate?: string | null;
  sentDate: string | null; // "2026-11-19"
  expectedBackDate: string | null; // Sent + the vendor's usual turnaround
  returnedDate: string | null;
  returnedBy?: { staffId?: string; userId?: string; name: string } | null; // Who checked it in: the user (admin) or staff member (Laundry app)
  vendorReference: string; // Their job number
  sentCount: number; // Items in the batch when it went out
  returnedCount: number | null; // Counted when it comes back (so far, while some are still with the vendor)
  sentLines?: SentLine[]; // What went out, kept after the items move on. Not on records sent before 2026-12-14
  invoice?: VendorInvoice | null; // Their invoice and our payment (Phase 7c)
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
