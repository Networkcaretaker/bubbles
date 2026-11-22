import type { Address, CreatedBy, Timestamp } from './shared_interface';
import type { Note } from './note_interface';

// The contact's role at their client
export type ContactRole =
  | 'primary'
  | 'billing'
  | 'operations'
  | 'captain'
  | 'stewardess'
  | 'property_manager'
  | 'owner'
  | 'other';

// The contact's role at their vendor (a shorter list of its own)
export type VendorContactRole = 'primary' | 'accounts' | 'driver' | 'other';

// What a contact is linked to: a client, a vendor, or nothing
export type ContactLinkKind = 'client' | 'vendor';

// A person at a client or a vendor. The link (and their role there) lives only here.
// A contact links to one client OR one vendor, never both: setting one clears the other.
export interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: Address;
  clientId?: string | null; // null when not linked to a client
  vendorId?: string | null; // null when not linked to a vendor
  role?: ContactRole | VendorContactRole | null;
  notes?: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
