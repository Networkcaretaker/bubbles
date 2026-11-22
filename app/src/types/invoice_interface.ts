import type { Address, CreatedBy, PricingUnit, Timestamp } from './shared_interface';

// Phase 10a (James, 2026-11-21). Invoices are made the VeriFactu way: numbered with no gaps in each series, never
// edited or deleted once issued, and fixed with a corrective invoice. A VeriFactu provider is connected in 10c.

// full = factura completa (client's name, tax number, address); simplified = factura simplificada / ticket
// (lavanderías: up to €3,000 incl. IVA)
export type InvoiceKind = 'full' | 'simplified';

// F = full, T = simplified (ticket), R = corrective (rectificativa). Each series numbers on its own, restarting each
// year: F2026-0001, T2026-0001, R2026-0001.
export type InvoiceSeries = 'F' | 'T' | 'R';

// issued; corrected = cancelled in full by a corrective invoice (still kept, never deleted)
export type InvoiceStatus = 'issued' | 'corrected';

export type InvoicePaymentStatus = 'unpaid' | 'part' | 'paid';

// Who issues or receives the invoice, copied when it's issued so later changes don't alter it
export interface InvoiceParty {
  name: string;
  taxId: string; // NIF / CIF / VAT number ('' allowed only for a simplified invoice's customer)
  address: Address;
}

// One line, copied from the work order's confirmed charge lines (negative on a corrective invoice)
export interface InvoiceLine {
  description: string;
  unit: PricingUnit;
  quantity: number;
  unitPrice: number;
  ivaRate: number; // 0.21
  amount: number; // quantity × unit price, without IVA
}

// The IVA for one rate: base and tax
export interface IvaLine {
  rate: number;
  base: number;
  iva: number;
}

// Stored in 'invoices'
export interface Invoice {
  id: string;
  series: InvoiceSeries;
  year: number; // The issue date's year (the series restarts each year)
  number: number; // 1, 2, 3… within series + year
  code: string; // "F2026-0001"
  kind: InvoiceKind;
  status: InvoiceStatus;
  issueDate: string; // "2026-11-21"
  workOrderId: string;
  clientId: string;
  clientJobId: string;
  issuer: InvoiceParty; // The laundry (Settings → Invoicing)
  customer: InvoiceParty; // On a simplified invoice the tax number and address may be empty
  lines: InvoiceLine[];
  ivaLines: IvaLine[];
  net: number;
  iva: number;
  total: number;
  footer: string; // Payment details etc. from Settings, as they were when issued
  // Corrective invoices: the invoice they cancel, and why
  correctsId?: string | null;
  correctsCode?: string | null;
  correctionReason?: string | null;
  // On a corrected invoice: the corrective invoice that cancelled it
  correctedById?: string | null;
  correctedByCode?: string | null;
  // Payments (10b): the sum allocated to it, and its state. Not set on invoices issued before 10b (= unpaid).
  // On a corrected invoice, money still allocated to it is the client's credit: it moves to the work order's next
  // invoice when that's issued, and anything left over is refunded.
  amountPaid?: number;
  paymentStatus?: InvoicePaymentStatus;
  timestamp?: Timestamp;
  createdBy?: CreatedBy; // Who issued it
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}

// The laundry's own invoice details (Settings → Invoicing), stored in 'settings/invoicing'
export interface InvoicingSettings {
  legalName: string; // e.g. "Lavafast S.L."
  tradeName: string; // Shown above it if different, e.g. "Bubbles Laundry"
  taxId: string; // NIF / CIF
  address: Address;
  email: string;
  phone: string;
  iban: string; // For transfers
  footer: string; // Printed at the bottom, e.g. "Payment by transfer within 30 days"
}
