import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';
import type { ItemSize } from './item_interface';
import type { Note } from './note_interface';

// Where a charge line's price came from: the item's size price, the item's price, the service's default, free, a
// quote's price or fixed price, the catalogue less a quote's discount (Phase 8f), a trip's delivery zone (Phase 9b),
// typed in by hand, or a manual line
export type ChargeSource = 'size' | 'item' | 'service' | 'free' | 'quote' | 'discount' | 'zone' | 'hand' | 'manual';

// One line of what the work order charges, and what its invoice will list (Phase 8d, 2026-11-20). Suggested from the
// batches grouped by service + item + size + unit + price ("Roller Ironing · Super King Duvet Cover × 10 @ €1.50",
// "Wash, Dry & Fold × 7 loads"), or added by hand. Each stores its own price, so catalogue changes never alter it.
// Amounts are without IVA.
export interface ChargeLine {
  id: string;
  key: string | null; // Grouping key of a suggested line (service|item|size|unit|price); null for a manual line
  serviceId: string | null; // null on a manual line not linked to a service, and on an "As quoted" line
  itemId: string | null;
  size: ItemSize | null;
  description: string; // "Roller Ironing · Super King Duvet Cover"
  unit: PricingUnit;
  quantity: number;
  unitPrice: number;
  ivaRate: number; // 0.21
  amount: number; // quantity × unit price, rounded to cents, without IVA
  source: ChargeSource;
  batchIds: string[]; // The batches it came from (none for a manual line)
  quoteId?: string | null; // The quote its price, discount or fixed price came from (Phase 8f)
  priceNote?: string | null; // "QU-0004 price", "10% off · QU-0004", "Fixed price · QU-0004"
  changedBy?: (CreatedBy & { at: string }) | null; // Set when its price or quantity was changed by hand
}

// What we expect to receive (from a copy now, from a quote in Phase 8), compared with what the batches count
export interface ExpectedItem {
  itemId: string;
  size?: ItemSize | null;
  quantity: number;
}

// scheduled (pickup booked, nothing here yet) → received → processing → ready →
// out for delivery → delivered, or ready → collected. Collected and delivered are the end: the laundry is handed over.
export type WorkOrderStatus =
  | 'scheduled'
  | 'received'
  | 'processing'
  | 'ready'
  | 'out-for-delivery'
  | 'collected'
  | 'delivered';

// How the laundry gets here and back. none = the client drops it off and collects it.
// Each collection and delivery is a trip in the 'logistics' collection (Phase 9b), kept in step with this choice.
export type Logistics = 'none' | 'collection' | 'delivery' | 'both';

// A laundry job booked against a Client Job. Stored in 'work-orders'.
export interface WorkOrder {
  id: string;
  number?: number; // Sequential, shown as WO-0001. Set automatically when the work order is created
  reference: string; // e.g. "my-serenity-261112"
  clientId: string;
  clientJobId: string;
  status: WorkOrderStatus;
  logistics: Logistics;
  // The day it's due to arrive (Laundry app New Order, James 2026-12-04): a scheduled drop-off's day, or the pickup's
  // day (it sets the collection trip's date; the trip is the one to change after that). Not set = not known.
  arrivalDate?: string | null;
  dueDate: string; // Day it's due, "2026-11-20" (no time). Pre-filled from the Client Job's usual turnaround
  dateReceived?: string | null; // ISO date-time, set when it becomes Received
  // Who booked it in (Feature Phase 9, James 2026-12-04): on the Laundry app the staff member (staffId); in the admin
  // app the signed-in user (userId, James 2026-12-10). Admin app = user, Laundry app = staff, Client app = client.
  receivedBy?: { staffId?: string; userId?: string; name: string } | null;
  dateReady?: string | null; // Set when it becomes Ready
  dateHandedOver?: string | null; // Set when it's Collected or Delivered
  bagsCount?: number | null; // Bags that arrived; labels are "Villa Sol 1/3", 2/3, 3/3
  lastBatchNumber?: number; // Last batch number used (B1, B2…), increased when a batch is added
  expectedItems?: ExpectedItem[]; // What we expect to receive; none = nothing to compare with
  copiedFromId?: string | null; // The previous work order its batches and expected items were copied from
  // Notes (James 2026-12-11), e.g. an issue reported in the Laundry app's Inspection for the whole order
  notes?: Note[];
  quoteId?: string | null; // The quote it was started from (8g): its expected items were copied from it
  itemsCount?: number | null; // Kept until batches count items (Phase 4)
  serviceIds: string[]; // Kept until batches and charge lines replace it (Phases 4 and 8)
  // Charge lines (Phase 8d): stored when someone confirms them; until then the work order shows the batches' preview.
  // Locked once invoiced (Phase 10).
  charges?: ChargeLine[];
  chargesConfirmed?: (CreatedBy & { at: string }) | null;
  quoteIds?: string[]; // The quotes its charge lines' prices came from, kept in step when they're saved (delete protection)
  // Its current invoice (Phase 10a): set when issued, cleared when that invoice is corrected. While set, the charges are locked.
  invoiceId?: string | null;
  invoiceCode?: string | null; // "F2026-0001"
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
