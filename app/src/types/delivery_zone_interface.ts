import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

export type DeliveryZoneStatus = 'active' | 'inactive';

// How a zone charges each trip (James, 2026-11-21: one price type per zone):
// free, a fixed price per trip, or a price per km (the km are entered on the trip)
export type ZonePricing = 'free' | 'fixed' | 'per-km';

// Where we collect from and deliver to, and what each trip there costs, e.g. "Zone 2: €40", "Distance: €2/km".
// Stored in 'delivery-zones'. Each Client Job has its usual zone; each collection or delivery trip charges its zone.
export interface DeliveryZone {
  id: string;
  name: string;
  status: DeliveryZoneStatus;
  pricing: ZonePricing;
  price: number | null; // Per trip (fixed) or per km (per-km); null when free
  places: string[]; // Ports and towns it covers, e.g. ["Port Adriano", "Santa Ponsa"]
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
