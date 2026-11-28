import type { Client } from '../types/client_interface';
import type { ChargeLine } from '../types/work_order_interface';
import type { Invoice, InvoiceKind, InvoiceLine, InvoiceParty, InvoiceSeries, InvoicingSettings, IvaLine } from '../types/invoice_interface';
import type { Address } from '../types/shared_interface';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Invoices (Phase 10a) ----------

// Lavanderías may issue simplified invoices up to €3,000 including IVA (RD 1619/2012, art. 4.2)
export const SIMPLIFIED_LIMIT = 3000;

export const INVOICE_KIND_OPTIONS: (Option<InvoiceKind> & { description: string })[] = [
  { value: 'full', label: 'Full invoice', description: 'With the client’s legal name, tax number and address (series F)' },
  { value: 'simplified', label: 'Simplified (ticket)', description: `For walk-ins, up to €3,000 incl. IVA (series T)` },
];

export const invoiceKindLabel = (kind?: InvoiceKind) => labelFrom(INVOICE_KIND_OPTIONS, kind);

export const SERIES_FOR_KIND: Record<InvoiceKind, InvoiceSeries> = { full: 'F', simplified: 'T' };

// "F2026-0001"
export const invoiceCode = (series: InvoiceSeries, year: number, number: number) => `${series}${year}-${String(number).padStart(4, '0')}`;

// The counter that numbers one series in one year: counters/invoices-F2026
export const invoiceCounterId = (series: InvoiceSeries, year: number) => `invoices-${series}${year}`;

// Individuals (walk-ins) get a ticket; everyone else a full invoice. Can be changed when issuing.
export const defaultInvoiceKind = (client: Pick<Client, 'clientType'> | undefined): InvoiceKind =>
  client?.clientType === 'individual' ? 'simplified' : 'full';

const round2 = (value: number) => Math.round(value * 100) / 100;

// The work order's confirmed charge lines as invoice lines
export const invoiceLinesFrom = (charges: ChargeLine[]): InvoiceLine[] =>
  charges.map((line) => ({
    description: line.description,
    unit: line.unit,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    ivaRate: line.ivaRate,
    amount: line.amount,
  }));

// A corrective invoice's lines: the original's, negative, so together they come to €0
export const creditLines = (lines: InvoiceLine[]): InvoiceLine[] =>
  lines.map((line) => ({ ...line, quantity: -line.quantity, amount: -line.amount }));

// IVA by rate (base and tax rounded per rate), and the totals
export function invoiceTotals(lines: InvoiceLine[]): { ivaLines: IvaLine[]; net: number; iva: number; total: number } {
  const byRate = new Map<number, number>();
  for (const line of lines) byRate.set(line.ivaRate, (byRate.get(line.ivaRate) ?? 0) + line.amount);
  const ivaLines = [...byRate.entries()]
    .sort(([a], [b]) => b - a)
    .map(([rate, base]) => ({ rate, base: round2(base), iva: round2(base * rate) }));
  const net = round2(ivaLines.reduce((sum, line) => sum + line.base, 0));
  const iva = round2(ivaLines.reduce((sum, line) => sum + line.iva, 0));
  return { ivaLines, net, iva, total: round2(net + iva) };
}

const hasAddress = (address?: Address) => Boolean(address?.street?.trim() && address?.city?.trim());

// What the laundry's details still need before invoices can be issued ([] = ready)
export function missingIssuerDetails(settings: Partial<InvoicingSettings> | undefined): string[] {
  const missing: string[] = [];
  if (!settings?.legalName?.trim()) missing.push('legal name');
  if (!settings?.taxId?.trim()) missing.push('NIF / CIF');
  if (!hasAddress(settings?.address)) missing.push('address (street and town)');
  return missing;
}

// What a client still needs for a full invoice ([] = ready)
export function missingCustomerDetails(client: Pick<Client, 'taxId' | 'address'>): string[] {
  const missing: string[] = [];
  if (!client.taxId?.trim()) missing.push('tax number');
  if (!hasAddress(client.address)) missing.push('address (street and town)');
  return missing;
}

export const issuerFrom = (settings: InvoicingSettings): InvoiceParty => ({
  name: settings.legalName.trim(),
  taxId: settings.taxId.trim().toUpperCase(),
  address: settings.address,
});

// The customer as printed: the invoice name if set, else the client's name; a ticket keeps whatever is known
export const customerFrom = (client: Pick<Client, 'name' | 'invoiceName' | 'taxId' | 'address'>): InvoiceParty => ({
  name: (client.invoiceName?.trim() || client.name).trim(),
  taxId: (client.taxId ?? '').trim().toUpperCase(),
  address: client.address ?? {},
});

// The invoice that currently counts for a work order: issued and not corrected
export const isLiveInvoice = (invoice: Pick<Invoice, 'status' | 'correctsId'>) => invoice.status === 'issued' && !invoice.correctsId;

// "21% IVA"
export const ivaRateLabel = (rate: number) => `${Math.round(rate * 1000) / 10}% IVA`;

// "Cancels F2026-0003" / "Cancelled by R2026-0001" ('' when neither)
export const correctionText = (invoice: Pick<Invoice, 'correctsCode' | 'correctedByCode'>) =>
  invoice.correctsCode ? `Cancels ${invoice.correctsCode}` : invoice.correctedByCode ? `Cancelled by ${invoice.correctedByCode}` : '';
