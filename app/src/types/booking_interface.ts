import type { Address, CreatedBy, Timestamp } from './shared_interface';
import type { Note } from './note_interface';

// new (waiting for us to confirm) → confirmed → completed, or cancelled
export type BookingStatus = 'new' | 'confirmed' | 'completed' | 'cancelled';

// Where it was made. Only 'admin' for now; the Client app and the Lavafast website come later
export type BookingSource = 'admin' | 'client-app' | 'website';

export type BookingTime = 'any' | 'morning' | 'afternoon';

// A request to bring us laundry (James, 2026-12-14). Stored in 'bookings'. Kept simple to build on: it isn't linked
// to a work order yet. The name and contact details are always on the booking itself, as it may come from someone who
// isn't a client.
export interface Booking {
  id: string;
  name: string;
  email: string;
  phone: string;
  clientId: string | null; // null = not one of our clients (yet)
  status: BookingStatus;
  source: BookingSource;
  arrival: 'pickup' | 'drop-off'; // We pick it up, or they drop it off
  handBack: 'deliver' | 'collect'; // We deliver it back, or they collect it
  date: string; // The day we get it, "2026-12-20"
  time: BookingTime;
  address: Address; // For the pickup or delivery; {} when neither
  bagsCount: number | null; // Roughly how many bags; null = not known
  details: string; // What it is, and anything we should know
  notes?: Note[]; // Our own notes
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
