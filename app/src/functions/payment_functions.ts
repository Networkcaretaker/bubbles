import type { Invoice, InvoicePaymentStatus } from '../types/invoice_interface';
import type { PaymentMethod } from '../types/payment_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { formatEuro } from './catalog_functions';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Payments (Phase 10b) ----------

export const PAYMENT_METHOD_OPTIONS: Option<PaymentMethod>[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'transfer', label: 'Bank transfer' },
  { value: 'bizum', label: 'Bizum' },
];

export const paymentMethodLabel = (method?: PaymentMethod) => labelFrom(PAYMENT_METHOD_OPTIONS, method);

export const PAYMENT_STATUS_LABELS: Record<InvoicePaymentStatus, string> = { unpaid: 'Unpaid', part: 'Part paid', paid: 'Paid' };
export const PAYMENT_STATUS_TONES: Record<InvoicePaymentStatus, BadgeTone> = { unpaid: 'warning', part: 'accent', paid: 'success' };

const round2 = (value: number) => Math.round(value * 100) / 100;

// An invoice that can be paid: issued, not corrected, not a corrective invoice
export const isPayable = (invoice: Pick<Invoice, 'status' | 'correctsId'>) => invoice.status === 'issued' && !invoice.correctsId;

// What's still to pay on a payable invoice (0 for any other)
export const invoiceDue = (invoice: Pick<Invoice, 'status' | 'correctsId' | 'total' | 'amountPaid'>) =>
  isPayable(invoice) ? Math.max(0, round2(invoice.total - (invoice.amountPaid ?? 0))) : 0;

// Unpaid / part paid / paid from the total and what's been paid (a cent's rounding counts as paid)
export function paymentStatusFor(total: number, paid: number): InvoicePaymentStatus {
  if (paid >= total - 0.005) return 'paid';
  return paid > 0.005 ? 'part' : 'unpaid';
}

// A payable invoice's status (invoices issued before payments existed count as unpaid)
export const invoicePaymentStatus = (invoice: Pick<Invoice, 'total' | 'amountPaid'>) => paymentStatusFor(invoice.total, invoice.amountPaid ?? 0);

// Money still held on a corrected invoice: the client's credit, moved to the next invoice or refunded
export const invoiceCredit = (invoice: Pick<Invoice, 'status' | 'amountPaid'>) => (invoice.status === 'corrected' ? round2(invoice.amountPaid ?? 0) : 0);

// A client's invoices still to pay, oldest first
export const openInvoices = (invoices: Invoice[]) =>
  invoices.filter((invoice) => invoiceDue(invoice) > 0).sort((a, b) => a.issueDate.localeCompare(b.issueDate) || a.code.localeCompare(b.code));

export const sumAmounts = (amounts: number[]) => round2(amounts.reduce((sum, amount) => sum + amount, 0));

// "€120.00", or "€120.00 · €40.00 due" when part of it is still to pay
export const invoiceAmounts = (invoice: Pick<Invoice, 'status' | 'correctsId' | 'total' | 'amountPaid'>) => {
  const due = invoiceDue(invoice);
  return `${formatEuro(invoice.total)}${due > 0 && due !== invoice.total ? ` · ${formatEuro(due)} due` : ''}`;
};
