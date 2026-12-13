import type { Note } from './note_interface';
import type { Address, CreatedBy, PricingUnit, Timestamp } from './shared_interface';

// Fixed in code; add new types here when needed
export type VendorType = 'carpet-cleaner' | 'dry-cleaner' | 'alterations-repair' | 'specialist-cleaner' | 'machine-service' | 'other';

export type VendorStatus = 'active' | 'inactive';

// How work usually gets to the vendor and back. Pre-fills the outsourcing record (workflow Phase 7).
export type VendorGoingOut = 'vendor-collects' | 'we-deliver';
export type VendorComingBack = 'vendor-delivers' | 'we-collect';

// How we usually pay them (they invoice each job and we pay straight away)
export type VendorPaymentMethod = 'cash' | 'card' | 'transfer';

// What a vendor charges us for one service, e.g. Dry Cleaning · per item · €6 (James, 2026-11-19)
export interface VendorPrice {
  serviceId: string;
  unit: PricingUnit;
  cost: number;
}

// A company we send work to, e.g. a carpet cleaner, or that services our machines. Stored in 'vendors'. Where we buy
// products are suppliers ('suppliers'); until 2026-12-13 they were vendors of type Supplier.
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
  prices?: VendorPrice[]; // What they charge us; fills in the expected cost of what we send them
  priceServiceIds?: string[]; // The services in `prices`, kept up to date automatically so they can be searched
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
