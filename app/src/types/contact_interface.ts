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

// The contact's role at their vendor or supplier (a shorter list of its own)
export type VendorContactRole = 'primary' | 'accounts' | 'driver' | 'other';

// What a contact is linked to: a client, a vendor, a supplier, or nothing
export type ContactLinkKind = 'client' | 'vendor' | 'supplier';

// A person at a client, a vendor or a supplier. The link (and their role there) lives only here.
// A contact links to only one of them: setting one clears the others.
export interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: Address;
  clientId?: string | null; // null when not linked to a client
  vendorId?: string | null; // null when not linked to a vendor
  supplierId?: string | null; // null when not linked to a supplier (from 2026-12-13)
  role?: ContactRole | VendorContactRole | null;
  notes?: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
