import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';
import type { ItemSize } from './item_interface';

// Quotes (Phase 8e, James 2026-11-20). A quote offers a client prices below (or instead of) the catalogue:
//  - attached to a client (all its jobs), one Client Job, or one work order (one-off; or the next work order, 8g)
//  - a % discount off the catalogue for anything it doesn't price itself
//  - specific prices: for an item + service (optionally one size), or for a service alone (e.g. per load)
//  - one-off only: a fixed total that replaces the calculated charges ("As quoted")
// Only Accepted quotes that haven't expired are used, most specific first: work order → Client Job → client (8f).

// draft → sent → accepted / declined
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined';

// One specific price. itemId null = the service for any item (e.g. Wash, Dry & Fold per load); size null = any size.
export interface QuotePrice {
  serviceId: string;
  itemId: string | null;
  size: ItemSize | null;
  unit: PricingUnit;
  price: number; // Without IVA
  expectedQuantity?: number | null; // Item prices only: how many we expect (e.g. 6 curtains), copied to a work order started from it (8g)
}

// Stored in 'quotes'
export interface Quote {
  id: string;
  number?: number; // Sequential, shown as QU-0001; set when created
  name: string; // e.g. "Villa Sol rates 2027"
  clientId: string;
  clientJobId: string | null; // Set = only this Client Job
  workOrderId: string | null; // Set = only this work order (one-off)
  oneOff?: boolean; // For one work order (8g). With no work order yet: the next one started from it, which it's then linked to
  status: QuoteStatus;
  sentAt?: string | null; // Day it was sent, "2026-11-20"
  decidedAt?: string | null; // Day it was accepted or declined
  validUntil: string | null; // Last day it applies, "2027-06-30"; null = no expiry
  discountPercent: number | null; // Off the catalogue for anything not priced below, e.g. 10
  prices: QuotePrice[];
  fixedPrice: number | null; // One-off quotes only: the whole order for this (without IVA)
  notes: string; // Terms or anything else agreed
  serviceIds: string[]; // The services in `prices`, kept in step (delete protection)
  itemIds: string[]; // The items in `prices`, kept in step
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
