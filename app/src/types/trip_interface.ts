import type { Address, CreatedBy, Timestamp } from './shared_interface';

// A collection (picking the laundry up) or a delivery (taking it back)
export type TripKind = 'collection' | 'delivery';

// A fixed slot (a date, maybe a time window, e.g. "Tue 10:00–12:00") or, for deliveries, "when ready": as soon as the
// work order is ready
export type TripTiming = 'slot' | 'when-ready';

// planned → done (the driver has collected or delivered it)
export type TripStatus = 'planned' | 'done';

export type TripPaymentMethod = 'cash' | 'card';

// A payment taken on a trip, noted when it's marked done (James, 2026-11-21). Phase 10 turns these into payments.
export interface TripPayment {
  method: TripPaymentMethod;
  amount: number; // € taken, with IVA
  note: string;
  by: CreatedBy;
  at: string;
  paymentId?: string | null; // The payment it became (10b); null = still to record (the work order had no invoice yet)
}

// One collection or delivery for a work order (Phase 9b). Stored in 'logistics' (James, 2026-11-16). Created from the
// work order's logistics choice (Both = one of each), with the Client Job's address and usual zone; each trip adds its
// own charge line at its zone's price.
export interface Trip {
  id: string;
  workOrderId: string;
  clientId: string;
  clientJobId: string;
  kind: TripKind;
  status: TripStatus;
  timing: TripTiming; // Collections are always a slot
  date: string | null; // "2026-11-28" (a slot's day); null = not booked yet, or when ready
  timeFrom: string | null; // "10:00"; null = any time that day
  timeTo: string | null; // "12:00"
  address: Address; // From the Client Job; can be changed (e.g. a yacht on a different berth)
  instructions: string; // For the driver, e.g. "Berth 14, ask for the captain"
  zoneId: string | null; // Its charge comes from this zone
  km: number | null; // For a per-km zone
  doneAt?: string | null; // Set when it's marked done (9c)
  doneBy?: CreatedBy | null;
  payment?: TripPayment | null; // A payment the driver took (9c); becomes a real payment in Phase 10
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
