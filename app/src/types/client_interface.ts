import type { Address, CreatedBy, Timestamp } from './shared_interface';
import type { Note } from './note_interface';

export type ClientStatus =
  | 'active'
  | 'inactive'
  | 'prospect'
  | 'suspended';

export type ClientType =
  | 'residential'
  | 'individual'
  | 'private-yacht'
  | 'property-management'
  | 'yacht-charters'
  | 'yacht-cleaning'
  | 'yacht-maintenance'
  | 'sport-club'
  | 'hotel-resort'
  | 'restaurant'
  | 'corporate'
  | 'other';

export type JobType =
  | 'residential'
  | 'mixed-apparel'
  | 'mens-apparel'
  | 'womens-apparel'
  | 'motor-yacht'
  | 'sailing-yacht'
  | 'golf-club'
  | 'tennis-club'
  | 'football-club'
  | 'hotel-resort'
  | 'restaurant'
  | 'general'; // Walk-ins and anything without a specific place

export const emojiMap: Record<JobType, string> = {
  'general': '🧺',
  'residential': '🏠',
  'mixed-apparel': '🧳',
  'mens-apparel': '👔',
  'womens-apparel': '👗',
  'motor-yacht': '🚤',
  'sailing-yacht': '⛵️',
  'golf-club': '⛳️',
  'tennis-club': '🎾',
  'football-club': '⚽️',
  'hotel-resort': '🏨',
  'restaurant': '🍴',
};

// A client's contacts and Client Jobs are separate collections linked by clientId
// ("contacts where clientId = client.id", "client-jobs where clientId = client.id")
export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: Address;
  clientType: ClientType;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
  status: ClientStatus;
  // Billing. Not set on clients added before 2026-11-15, which counts as "on receipt".
  paymentTerms?: PaymentTerms;
  paymentDay?: PaymentDay | null; // Only for 'fixed-date': the day of the month they pay everything outstanding
  invoiceEmail?: string; // Where invoices go; if empty, the Billing contact's email, then the client's email
  taxId?: string; // NIF / CIF / VAT number, needed for a full invoice (Phase 10a)
  invoiceName?: string; // Legal name for invoices, if different from the name (e.g. "Villa Sol Rentals S.L.")
  notes?: Note[];
}

// On receipt: they pay each invoice when they get it. Fixed date: they pay all outstanding invoices on a set day.
export type PaymentTerms = 'on-receipt' | 'fixed-date';

// Day of the month (1–28, so it exists in every month) or the last day of the month
export type PaymentDay = number | 'last';
