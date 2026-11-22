import { collection, doc, getDocs, orderBy, query, runTransaction, where } from 'firebase/firestore';
import type { Transaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere, updatedFields } from './firebase/crud';
import { logRecord } from './activity_service';

// "€50.00 (F2026-0001, F2026-0002)" for the activity log
const paymentLabel = (payment: Payment) =>
  `€${Math.abs(payment.amount).toFixed(2)}${payment.allocations.length ? ` (${payment.allocations.map((entry) => entry.invoiceCode).join(', ')})` : ''}`;
import type { CreatedBy } from '../types/shared_interface';
import type { Invoice } from '../types/invoice_interface';
import type { Payment, PaymentMethod } from '../types/payment_interface';
import type { Trip } from '../types/trip_interface';
import { formatEuro } from '../functions/catalog_functions';
import { invoiceCredit, invoiceDue, isPayable, paymentStatusFor, sumAmounts } from '../functions/payment_functions';
import { todayString } from '../functions/quote_functions';

const base = createCrudService<Payment>('payments', {
  label: 'payment',
  sort: [orderBy('timestamp.createdAt', 'desc')],
  activity: { describe: (p) => (typeof p.amount === 'number' ? `€${p.amount.toFixed(2)}` : undefined) },
});

const round2 = (value: number) => Math.round(value * 100) / 100;
const newestFirst = (payments: Payment[]) => payments.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));

// What's typed when recording a payment: the client, and how much goes to each of their invoices
export interface PaymentInput {
  clientId: string;
  date: string;
  method: PaymentMethod;
  reference: string;
  note: string;
  allocations: { invoiceId: string; amount: number }[];
  tripId?: string | null; // A driver's payment (9c) being recorded
}

// ---------- Used inside transactions (reads first, then writes) ----------

// Reads the invoices a payment will go to
export async function readInvoices(transaction: Transaction, ids: string[]): Promise<Map<string, Invoice>> {
  const docs = await Promise.all([...new Set(ids)].map((id) => transaction.get(doc(db, 'invoices', id))));
  return new Map(docs.filter((snap) => snap.exists()).map((snap) => [snap.id, { ...(snap.data() as Invoice), id: snap.id }]));
}

// Checks a payment against its invoices and writes it, updating each invoice's amount paid. Each invoice must be the
// client's, payable, and owe at least what's put on it (no overpaying).
export function writePayment(transaction: Transaction, input: PaymentInput, invoices: Map<string, Invoice>, createdBy: CreatedBy | undefined): Payment {
  const allocations = input.allocations.filter((entry) => entry.amount !== 0).map((entry) => ({ ...entry, amount: round2(entry.amount) }));
  if (!allocations.length) throw new AppError('Choose at least one invoice and an amount.', 'invalid');
  if (new Set(allocations.map((entry) => entry.invoiceId)).size !== allocations.length) throw new AppError('An invoice is listed twice.', 'invalid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new AppError('Choose the day it was paid.', 'invalid');
  const rows = allocations.map((entry) => {
    const invoice = invoices.get(entry.invoiceId);
    if (!invoice || invoice.clientId !== input.clientId) throw new AppError('That invoice isn’t one of this client’s.', 'invalid');
    if (!isPayable(invoice)) throw new AppError(`${invoice.code} can’t be paid: it’s ${invoice.correctsId ? 'a corrective invoice' : 'been corrected'}.`, 'invalid');
    if (!(Number.isFinite(entry.amount) && entry.amount > 0)) throw new AppError(`${invoice.code}: the amount must be more than €0.`, 'invalid');
    const due = invoiceDue(invoice);
    if (entry.amount > due + 0.005) throw new AppError(`${invoice.code} only has ${formatEuro(due)} left to pay.`, 'invalid');
    return { invoice, amount: entry.amount };
  });
  const ref = doc(collection(db, 'payments'));
  const now = new Date().toISOString();
  const payment: Payment = {
    id: ref.id,
    clientId: input.clientId,
    direction: 'in',
    date: input.date,
    method: input.method,
    amount: sumAmounts(rows.map((row) => row.amount)),
    allocations: rows.map((row) => ({ invoiceId: row.invoice.id, invoiceCode: row.invoice.code, amount: row.amount })),
    invoiceIds: rows.map((row) => row.invoice.id),
    reference: input.reference.trim(),
    note: input.note.trim(),
    tripId: input.tripId ?? null,
    timestamp: { createdAt: now, updatedAt: now },
    createdBy,
    updatedBy: createdBy,
  };
  transaction.set(ref, payment);
  for (const row of rows) {
    const paid = round2((row.invoice.amountPaid ?? 0) + row.amount);
    transaction.update(doc(db, 'invoices', row.invoice.id), { amountPaid: paid, paymentStatus: paymentStatusFor(row.invoice.total, paid), ...updatedFields(now) });
  }
  return payment;
}

// ---------- The service ----------

export const paymentService = {
  ...base,
  create: () => Promise.reject(new AppError('Use Record payment.', 'invalid')),
  update: () => Promise.reject(new AppError('A payment can’t be changed. Delete it and record it again.', 'invalid')),

  getForClient: async (clientId: string) => newestFirst(await listWhere<Payment>('payments', 'clientId', clientId, "load the client's payments")),

  async getForInvoice(invoiceId: string): Promise<Payment[]> {
    try {
      const snap = await getDocs(query(collection(db, 'payments'), where('invoiceIds', 'array-contains', invoiceId)));
      return newestFirst(snap.docs.map((entry) => ({ ...(entry.data() as Payment), id: entry.id })));
    } catch (error) {
      throw friendlyError("load the invoice's payments", error);
    }
  },

  // Records money received, shared across the client's invoices. A driver's payment (tripId) is linked to its trip.
  async record(input: PaymentInput): Promise<Payment> {
    const createdBy = await currentUserStamp();
    try {
      return await runTransaction(db, async (transaction) => {
        const invoices = await readInvoices(transaction, input.allocations.map((entry) => entry.invoiceId));
        const tripRef = input.tripId ? doc(db, 'logistics', input.tripId) : null;
        const tripDoc = tripRef ? await transaction.get(tripRef) : null;
        const trip = tripDoc?.exists() ? (tripDoc.data() as Trip) : null;
        if (tripRef && !trip?.payment) throw new AppError('That trip has no payment noted.', 'invalid');
        if (trip?.payment?.paymentId) throw new AppError('That driver’s payment has already been recorded.', 'invalid');
        const payment = writePayment(transaction, input, invoices, createdBy);
        if (tripRef) transaction.update(tripRef, { 'payment.paymentId': payment.id, ...updatedFields(payment.timestamp!.createdAt) });
        return payment;
      }).then((payment) => {
        logRecord('other', 'payments', 'payment', payment.id, paymentLabel(payment), { detail: 'Recorded' });
        return payment;
      });
    } catch (error) {
      throw friendlyError('record the payment', error);
    }
  },

  // Refunds credit left on a corrected invoice (money paid before it was corrected, not needed by the next invoice)
  async refund(input: { clientId: string; invoiceId: string; amount: number; method: PaymentMethod; date?: string; note: string }): Promise<Payment> {
    const createdBy = await currentUserStamp();
    const amount = round2(input.amount);
    try {
      return await runTransaction(db, async (transaction) => {
        const invoice = (await readInvoices(transaction, [input.invoiceId])).get(input.invoiceId);
        if (!invoice || invoice.clientId !== input.clientId) throw new AppError('That invoice isn’t one of this client’s.', 'invalid');
        const credit = invoiceCredit(invoice);
        if (!(amount > 0)) throw new AppError('The refund must be more than €0.', 'invalid');
        if (amount > credit + 0.005) throw new AppError(`${invoice.code} only has ${formatEuro(credit)} of credit to refund.`, 'invalid');
        const ref = doc(collection(db, 'payments'));
        const now = new Date().toISOString();
        const payment: Payment = {
          id: ref.id,
          clientId: input.clientId,
          direction: 'out',
          date: input.date ?? todayString(),
          method: input.method,
          amount: -amount,
          allocations: [{ invoiceId: invoice.id, invoiceCode: invoice.code, amount: -amount }],
          invoiceIds: [invoice.id],
          reference: '',
          note: input.note.trim(),
          tripId: null,
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };
        transaction.set(ref, payment);
        const paid = round2((invoice.amountPaid ?? 0) - amount);
        transaction.update(doc(db, 'invoices', invoice.id), { amountPaid: paid, paymentStatus: paymentStatusFor(invoice.total, paid), ...updatedFields(now) });
        return payment;
      }).then((payment) => {
        logRecord('other', 'payments', 'refund', payment.id, paymentLabel(payment), { detail: 'Recorded' });
        return payment;
      });
    } catch (error) {
      throw friendlyError('record the refund', error);
    }
  },

  // Deletes a payment recorded by mistake: its amounts come off its invoices again, and a driver's payment goes back
  // to "to record".
  async remove(id: string): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        const ref = doc(db, 'payments', id);
        const snap = await transaction.get(ref);
        if (!snap.exists()) throw new AppError('This payment doesn’t exist. It may have been deleted.', 'not-found');
        const payment = snap.data() as Payment;
        const invoices = await readInvoices(transaction, payment.allocations.map((entry) => entry.invoiceId));
        const tripRef = payment.tripId ? doc(db, 'logistics', payment.tripId) : null;
        const tripDoc = tripRef ? await transaction.get(tripRef) : null;
        const now = new Date().toISOString();
        for (const entry of payment.allocations) {
          const invoice = invoices.get(entry.invoiceId);
          if (!invoice) continue;
          const paid = round2((invoice.amountPaid ?? 0) - entry.amount);
          if (paid < -0.005) throw new AppError(`Deleting it would leave ${invoice.code} paid below €0.`, 'invalid');
          transaction.update(doc(db, 'invoices', invoice.id), { amountPaid: Math.max(0, paid), paymentStatus: paymentStatusFor(invoice.total, Math.max(0, paid)), ...updatedFields(now) });
        }
        if (tripRef && tripDoc?.exists() && (tripDoc.data() as Trip).payment?.paymentId === id) transaction.update(tripRef, { 'payment.paymentId': null, ...updatedFields(now) });
        transaction.delete(ref);
        return payment;
      }).then((payment) => logRecord('delete', 'payments', payment.direction === 'out' ? 'refund' : 'payment', id, paymentLabel(payment)));
    } catch (error) {
      throw friendlyError('delete the payment', error);
    }
  },
};
