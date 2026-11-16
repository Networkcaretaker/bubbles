import type { CreatedBy, Timestamp } from './shared_interface';
import type { ItemSize } from './item_interface';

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
// Trip dates and addresses will live in a separate logistics collection later (James, 2026-11-16).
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
  dueDate: string; // Day it's due, "2026-11-20" (no time). Pre-filled from the Client Job's usual turnaround
  dateReceived?: string | null; // ISO date-time, set when it becomes Received
  dateReady?: string | null; // Set when it becomes Ready
  dateHandedOver?: string | null; // Set when it's Collected or Delivered
  bagsCount?: number | null; // Bags that arrived; labels are "Villa Sol 1/3", 2/3, 3/3
  lastBatchNumber?: number; // Last batch number used (B1, B2…), increased when a batch is added
  expectedItems?: ExpectedItem[]; // What we expect to receive; none = nothing to compare with
  copiedFromId?: string | null; // The previous work order its batches and expected items were copied from
  itemsCount?: number | null; // Kept until batches count items (Phase 4)
  serviceIds: string[]; // Kept until batches and charge lines replace it (Phases 4 and 8)
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
