import type { CreatedBy, Timestamp } from './shared_interface';

// Phase 10b (James, 2026-11-21)
export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'bizum';

// in = money received; out = a refund (e.g. credit left after a corrected invoice)
export type PaymentDirection = 'in' | 'out';

// How much of a payment went to one invoice. Refunds have a negative amount.
export interface PaymentAllocation {
  invoiceId: string;
  invoiceCode: string;
  amount: number;
}

// Money received from (or refunded to) a client, shared across one or more of their invoices. Stored in 'payments'.
// The allocations always add up to the amount; each invoice's `amountPaid` is the sum of what's allocated to it.
export interface Payment {
  id: string;
  clientId: string;
  direction: PaymentDirection;
  date: string; // "2026-11-21"
  method: PaymentMethod;
  amount: number; // € with IVA; positive in, negative out
  allocations: PaymentAllocation[];
  invoiceIds: string[]; // The allocations' invoices, kept in step so they can be searched
  reference: string; // e.g. the transfer's reference
  note: string;
  tripId?: string | null; // Taken by the driver on this trip (9c)
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
