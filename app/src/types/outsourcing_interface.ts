import type { CreatedBy, Timestamp } from './shared_interface';
import type { VendorComingBack, VendorGoingOut } from './vendor_interface';
import type { Note } from './note_interface';

// to send → sent → returned → checked
export type OutsourcingStatus = 'to-send' | 'sent' | 'returned' | 'checked';

// A batch or sub-batch sent to a vendor (e.g. a suit for dry cleaning, a carpet job). Stored in 'outsourcing'.
// One record per batch sent out (James, 2026-11-19). Sending it moves the batch to At vendor; checking it back in
// moves it on to Packing. The vendor's invoice and payment (Phase 7c) will sit on the record too.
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
  sentDate: string | null; // "2026-11-19"
  expectedBackDate: string | null; // Sent + the vendor's usual turnaround
  returnedDate: string | null;
  vendorReference: string; // Their job number
  sentCount: number; // Items in the batch when it went out
  returnedCount: number | null; // Counted when it comes back
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
