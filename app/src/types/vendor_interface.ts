import type { Note } from './note_interface';
import type { Address, CreatedBy, Timestamp } from './shared_interface';

// Fixed in code; add new types here when needed
export type VendorType = 'carpet-cleaner' | 'dry-cleaner' | 'alterations-repair' | 'specialist-cleaner' | 'supplier' | 'other';

export type VendorStatus = 'active' | 'inactive';

// How work usually gets to the vendor and back. Pre-fills the outsourcing record (workflow Phase 7).
export type VendorGoingOut = 'vendor-collects' | 'we-deliver';
export type VendorComingBack = 'vendor-delivers' | 'we-collect';

// How we usually pay them (they invoice each job and we pay straight away)
export type VendorPaymentMethod = 'cash' | 'card' | 'transfer';

// A company we send work to, e.g. a carpet cleaner. Stored in 'vendors'.
export interface Vendor {
  id: string;
  name: string;
  type: VendorType;
  status: VendorStatus;
  taxId: string; // NIF / CIF, as on their invoices
  // The company's own phone, email and address. People at the vendor are contacts linked by vendorId.
  phone: string;
  email: string;
  address: Address;
  goingOut: VendorGoingOut | null;
  comingBack: VendorComingBack | null;
  turnaroundDays: number | null;
  paymentMethod: VendorPaymentMethod | null;
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
