import { doc, orderBy, runTransaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere, updatedFields } from './firebase/crud';
import { logRecord } from './activity_service';
import type { Invoice, InvoiceKind, InvoicingSettings } from '../types/invoice_interface';
import type { WorkOrder } from '../types/work_order_interface';
import type { Client } from '../types/client_interface';
import {
  SERIES_FOR_KIND,
  SIMPLIFIED_LIMIT,
  creditLines,
  customerFrom,
  invoiceCode,
  invoiceCounterId,
  invoiceLinesFrom,
  invoiceTotals,
  issuerFrom,
  missingCustomerDetails,
  missingIssuerDetails,
} from '../functions/invoice_functions';
import { formatEuro } from '../functions/catalog_functions';
import { todayString } from '../functions/quote_functions';
import { workOrderNumber } from '../functions/work_order_functions';
import { EMPTY_INVOICING } from './settings_service';
import { paymentService, readInvoices } from './payment_service';
import type { Payment } from '../types/payment_interface';
import { invoiceCredit, paymentStatusFor } from '../functions/payment_functions';

const round2 = (value: number) => Math.round(value * 100) / 100;

const base = createCrudService<Invoice>('invoices', { label: 'invoice', sort: [orderBy('timestamp.createdAt', 'desc')] });

const newestFirst = (invoices: Invoice[]) => invoices.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));

// Invoices are only ever issued or corrected through the functions below (VeriFactu: no edits, no deletes). The
// Firestore rules enforce the same.
export const invoiceService = {
  getAll: base.getAll,
  getOne: base.getOne,
  create: () => Promise.reject(new AppError('Invoices are issued from their work order.', 'invalid')),
  update: () => Promise.reject(new AppError('An issued invoice can’t be changed. Correct it instead.', 'invalid')),
  remove: () => Promise.reject(new AppError('Invoices are never deleted. Correct it instead.', 'invalid')),

  getForWorkOrder: async (workOrderId: string) => newestFirst(await listWhere<Invoice>('invoices', 'workOrderId', workOrderId, "load the work order's invoices")),
  getForClient: async (clientId: string) => newestFirst(await listWhere<Invoice>('invoices', 'clientId', clientId, "load the client's invoices")),

  // Issues the work order's invoice from its confirmed charge lines, with the next number in its series, in one step
  // (two people issuing at once never get the same number, and numbers have no gaps). The work order's charges are
  // then locked until the invoice is corrected.
  async issue(workOrderId: string, kind: InvoiceKind, today = todayString()): Promise<Invoice> {
    const createdBy = await currentUserStamp();
    // Corrected invoices still holding the client's money, and their payments (re-read inside the transaction)
    const withCredit = (await invoiceService.getForWorkOrder(workOrderId)).filter((entry) => invoiceCredit(entry) > 0);
    const credit = {
      invoiceIds: withCredit.map((entry) => entry.id),
      paymentIds: [...new Set((await Promise.all(withCredit.map((entry) => paymentService.getForInvoice(entry.id)))).flat().map((payment) => payment.id))],
    };
    try {
      return await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'work-orders', workOrderId);
        const orderDoc = await transaction.get(orderRef);
        if (!orderDoc.exists()) throw new AppError('This work order doesn’t exist. It may have been deleted.', 'not-found');
        const order = { ...(orderDoc.data() as WorkOrder), id: orderDoc.id };
        const name = workOrderNumber(order);
        if (order.invoiceId) throw new AppError(`${name} already has invoice ${order.invoiceCode ?? ''}. Correct it first to issue a new one.`, 'invalid');
        if (!order.chargesConfirmed || !order.charges?.length) throw new AppError(`Confirm ${name}'s charges before issuing its invoice.`, 'invalid');

        const settingsDoc = await transaction.get(doc(db, 'settings', 'invoicing'));
        const settings: InvoicingSettings = { ...EMPTY_INVOICING, ...(settingsDoc.exists() ? (settingsDoc.data() as Partial<InvoicingSettings>) : {}) };
        const missingIssuer = missingIssuerDetails(settings);
        if (missingIssuer.length) throw new AppError(`Add the laundry's ${missingIssuer.join(', ')} in Settings → Invoicing first.`, 'invalid');

        const clientDoc = await transaction.get(doc(db, 'clients', order.clientId));
        if (!clientDoc.exists()) throw new AppError('The work order’s client doesn’t exist any more.', 'not-found');
        const client = clientDoc.data() as Client;
        if (kind === 'full') {
          const missing = missingCustomerDetails(client);
          if (missing.length) throw new AppError(`A full invoice needs the client's ${missing.join(' and ')}.`, 'invalid');
        }

        const lines = invoiceLinesFrom(order.charges);
        const totals = invoiceTotals(lines);
        if (totals.total <= 0) throw new AppError('The invoice total must be more than €0.', 'invalid');
        if (kind === 'simplified' && totals.total > SIMPLIFIED_LIMIT) {
          throw new AppError(`A simplified invoice can be at most ${formatEuro(SIMPLIFIED_LIMIT)} incl. IVA; this one is ${formatEuro(totals.total)}. Issue a full invoice.`, 'invalid');
        }

        const series = SERIES_FOR_KIND[kind];
        const year = Number(today.slice(0, 4));
        const counterRef = doc(db, 'counters', invoiceCounterId(series, year));
        const counter = await transaction.get(counterRef);
        const number = ((counter.data()?.last as number | undefined) ?? 0) + 1;
        const code = invoiceCode(series, year, number);
        const ref = doc(db, 'invoices', code); // The code is the id, so a number can never be used twice
        const now = new Date().toISOString();
        const invoice: Invoice = {
          id: ref.id,
          series,
          year,
          number,
          code,
          kind,
          status: 'issued',
          issueDate: today,
          workOrderId: order.id,
          clientId: order.clientId,
          clientJobId: order.clientJobId,
          issuer: issuerFrom(settings),
          customer: customerFrom(client),
          lines,
          ...totals,
          footer: [settings.footer, settings.iban ? `IBAN ${settings.iban}` : ''].filter(Boolean).join('\n'),
          correctsId: null,
          correctsCode: null,
          correctionReason: null,
          correctedById: null,
          correctedByCode: null,
          amountPaid: 0,
          paymentStatus: 'unpaid',
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };

        // Credit (10b): money paid on this work order's corrected invoices moves to the new one, oldest payment first,
        // up to its total. Anything left stays as credit on the corrected invoice, to refund.
        const creditInvoices = await readInvoices(transaction, credit.invoiceIds);
        const creditPayments = (await Promise.all(credit.paymentIds.map((id) => transaction.get(doc(db, 'payments', id)))))
          .filter((snap) => snap.exists())
          .map((snap) => ({ ...(snap.data() as Payment), id: snap.id }))
          .sort((a, b) => (a.timestamp?.createdAt ?? '').localeCompare(b.timestamp?.createdAt ?? ''));
        let room = invoice.total;
        const creditPaid = new Map([...creditInvoices.values()].map((entry) => [entry.id, entry.amountPaid ?? 0]));
        for (const payment of creditPayments) {
          let moved = 0;
          const allocations = payment.allocations.map((entry) => {
            if (room <= 0.005 || entry.amount <= 0 || invoiceCredit(creditInvoices.get(entry.invoiceId) ?? { status: 'issued' }) <= 0) return entry;
            const move = round2(Math.min(entry.amount, room));
            room = round2(room - move);
            moved = round2(moved + move);
            creditPaid.set(entry.invoiceId, round2((creditPaid.get(entry.invoiceId) ?? 0) - move));
            return { ...entry, amount: round2(entry.amount - move) };
          });
          if (!moved) continue;
          const kept = allocations.filter((entry) => Math.abs(entry.amount) > 0.005);
          const next = [...kept, { invoiceId: ref.id, invoiceCode: code, amount: moved }];
          transaction.update(doc(db, 'payments', payment.id), { allocations: next, invoiceIds: [...new Set(next.map((entry) => entry.invoiceId))], ...updatedFields(now) });
          invoice.amountPaid = round2((invoice.amountPaid ?? 0) + moved);
        }
        invoice.paymentStatus = paymentStatusFor(invoice.total, invoice.amountPaid ?? 0);

        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, invoice);
        transaction.update(orderRef, { invoiceId: ref.id, invoiceCode: code, ...updatedFields(now) });
        for (const [id, paid] of creditPaid) {
          const old = creditInvoices.get(id)!;
          if (Math.abs(paid - (old.amountPaid ?? 0)) > 0.005) {
            transaction.update(doc(db, 'invoices', id), { amountPaid: Math.max(0, paid), paymentStatus: paymentStatusFor(old.total, Math.max(0, paid)), ...updatedFields(now) });
          }
        }
        return invoice;
      }).then((invoice) => {
        logRecord('other', 'invoices', 'invoice', invoice.id, invoice.code, { detail: 'Issued' });
        return invoice;
      });
    } catch (error) {
      throw friendlyError('issue the invoice', error);
    }
  },

  // Corrects an issued invoice (James, 2026-11-21: credit it, then re-issue): a corrective invoice (series R) with
  // the same lines negative, so together they come to €0. The original is marked corrected; the work order's charges
  // unlock so they can be fixed and a new invoice issued.
  async correct(invoiceId: string, reason: string, today = todayString()): Promise<Invoice> {
    const why = reason.trim();
    if (!why) throw new AppError('Say why the invoice is being corrected, e.g. wrong quantity of duvets.', 'invalid');
    const createdBy = await currentUserStamp();
    try {
      return await runTransaction(db, async (transaction) => {
        const originalRef = doc(db, 'invoices', invoiceId);
        const originalDoc = await transaction.get(originalRef);
        if (!originalDoc.exists()) throw new AppError('This invoice doesn’t exist.', 'not-found');
        const original = { ...(originalDoc.data() as Invoice), id: originalDoc.id };
        if (original.correctsId) throw new AppError('A corrective invoice can’t itself be corrected.', 'invalid');
        if (original.status !== 'issued') throw new AppError(`${original.code} has already been corrected by ${original.correctedByCode ?? 'a corrective invoice'}.`, 'invalid');

        const orderRef = doc(db, 'work-orders', original.workOrderId);
        const orderDoc = await transaction.get(orderRef);
        const year = Number(today.slice(0, 4));
        const counterRef = doc(db, 'counters', invoiceCounterId('R', year));
        const counter = await transaction.get(counterRef);
        const number = ((counter.data()?.last as number | undefined) ?? 0) + 1;
        const code = invoiceCode('R', year, number);
        const ref = doc(db, 'invoices', code);
        const now = new Date().toISOString();
        const lines = creditLines(original.lines);
        const corrective: Invoice = {
          ...original,
          id: ref.id,
          series: 'R',
          year,
          number,
          code,
          status: 'issued',
          issueDate: today,
          lines,
          ...invoiceTotals(lines),
          correctsId: original.id,
          correctsCode: original.code,
          correctionReason: why,
          correctedById: null,
          correctedByCode: null,
          amountPaid: 0, // Not paid itself: money on the original stays there as credit
          paymentStatus: 'unpaid',
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };
        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, corrective);
        transaction.update(originalRef, { status: 'corrected', correctedById: ref.id, correctedByCode: code, ...updatedFields(now) });
        if (orderDoc.exists() && (orderDoc.data() as WorkOrder).invoiceId === original.id) {
          transaction.update(orderRef, { invoiceId: null, invoiceCode: null, ...updatedFields(now) });
        }
        return corrective;
      }).then((corrective) => {
        logRecord('other', 'invoices', 'invoice', invoiceId, corrective.correctsCode ?? '', { detail: `Corrected (${corrective.code})` });
        return corrective;
      });
    } catch (error) {
      throw friendlyError('correct the invoice', error);
    }
  },
};
