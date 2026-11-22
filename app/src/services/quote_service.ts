import { collection, doc, getDoc, orderBy, runTransaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere } from './firebase/crud';
import { logRecord } from './activity_service';
import type { Quote, QuoteStatus } from '../types/quote_interface';
import type { ClientJob } from '../types/client_job_interface';
import type { WorkOrder } from '../types/work_order_interface';
import { quoteIdsOf, quoteNumber, quotePriceKey, todayString } from '../functions/quote_functions';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';

// Quotes (Phase 8e) in 'quotes'. Numbered QU-0001… from counters/quotes, like work orders.
const base = createCrudService<Quote>('quotes', {
  label: 'quote',
  sort: [orderBy('timestamp.createdAt', 'desc')],
  activity: { describe: (quote) => quoteNumber(quote as { number?: number }) },
});
const counterRef = doc(db, 'counters', 'quotes');

// What staff fill in; status, numbers and the kept-in-step ids are set here
export type QuoteValues = Pick<Quote, 'name' | 'clientId' | 'clientJobId' | 'workOrderId' | 'oneOff' | 'validUntil' | 'discountPercent' | 'prices' | 'fixedPrice' | 'notes'>;

const round2 = (value: number) => Math.round(value * 100) / 100;

// Checks the values and tidies them (trimmed text, rounded prices); throws a clear message when something's wrong
async function checked(values: QuoteValues): Promise<QuoteValues & ReturnType<typeof quoteIdsOf>> {
  const name = values.name.trim();
  if (!name) throw new AppError('Give the quote a name, e.g. Villa Sol rates 2027.', 'invalid');
  if (!values.clientId) throw new AppError('Choose the client the quote is for.', 'invalid');
  if (values.workOrderId && !values.clientJobId) throw new AppError('A work order quote also needs its Client Job.', 'invalid');
  // A quote on a work order is one-off; a one-off quote is for one Client Job's work order (that one, or the next)
  const oneOff = Boolean(values.workOrderId || values.oneOff);
  if (oneOff && !values.clientJobId) throw new AppError('A one-off quote needs its Client Job.', 'invalid');
  if (values.clientJobId) {
    const job = await getDoc(doc(db, 'client-jobs', values.clientJobId));
    if (!job.exists() || (job.data() as ClientJob).clientId !== values.clientId) throw new AppError('That Client Job belongs to another client.', 'invalid');
  }
  if (values.workOrderId) {
    const order = await getDoc(doc(db, 'work-orders', values.workOrderId));
    if (!order.exists() || (order.data() as WorkOrder).clientJobId !== values.clientJobId) throw new AppError('That work order belongs to another Client Job.', 'invalid');
  }
  const discount = values.discountPercent;
  if (discount !== null && !(Number.isFinite(discount) && discount > 0 && discount < 100)) throw new AppError('The discount must be between 0 and 100%.', 'invalid');
  if (values.fixedPrice !== null) {
    if (!oneOff) throw new AppError('A fixed price is only for a one-off quote (one work order).', 'invalid');
    if (!(Number.isFinite(values.fixedPrice) && values.fixedPrice >= 0)) throw new AppError('The fixed price must be 0 or more.', 'invalid');
  }
  if (values.validUntil !== null && !/^\d{4}-\d{2}-\d{2}$/.test(values.validUntil)) throw new AppError('Choose the last day the quote is valid, or leave it open.', 'invalid');
  const prices = values.prices.map((price) => {
    if (!price.serviceId) throw new AppError('Choose a service for every price.', 'invalid');
    if (!(Number.isFinite(price.price) && price.price >= 0)) throw new AppError('Every price must be 0 or more.', 'invalid');
    const expected = price.itemId ? (price.expectedQuantity ?? null) : null;
    if (expected !== null && !(Number.isInteger(expected) && expected > 0)) throw new AppError('An expected quantity must be a whole number above 0.', 'invalid');
    return { serviceId: price.serviceId, itemId: price.itemId || null, size: price.itemId ? (price.size ?? null) : null, unit: price.unit, price: round2(price.price), expectedQuantity: expected };
  });
  if (new Set(prices.map(quotePriceKey)).size !== prices.length) throw new AppError('The same service, item, size and unit is priced twice.', 'invalid');
  return {
    ...values,
    name,
    oneOff,
    notes: values.notes.trim(),
    discountPercent: discount === null ? null : round2(discount),
    fixedPrice: values.fixedPrice === null ? null : round2(values.fixedPrice),
    prices,
    ...quoteIdsOf(prices),
  };
}

export const quoteService = {
  getAll: base.getAll,
  getOne: base.getOne,

  // Newest first
  async getForClient(clientId: string): Promise<Quote[]> {
    const quotes = await listWhere<Quote>('quotes', 'clientId', clientId, "load the client's quotes");
    return quotes.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));
  },

  // A new quote starts as a Draft, with the next number (one transaction, so two never get the same number)
  async create(values: QuoteValues): Promise<Quote> {
    const clean = await checked(values);
    try {
      const createdBy = await currentUserStamp();
      return await runTransaction(db, async (transaction) => {
        const counter = await transaction.get(counterRef);
        const number = ((counter.data()?.last as number | undefined) ?? 0) + 1;
        const ref = doc(collection(db, 'quotes'));
        const now = new Date().toISOString();
        const record: Quote = { ...clean, id: ref.id, number, status: 'draft', sentAt: null, decidedAt: null, timestamp: { createdAt: now, updatedAt: now }, createdBy, updatedBy: createdBy };
        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, record);
        return record;
      }).then((record) => {
        logRecord('create', 'quotes', 'quote', record.id, quoteNumber(record));
        return record;
      });
    } catch (error) {
      throw friendlyError('create the quote', error);
    }
  },

  async update(id: string, values: QuoteValues): Promise<Quote> {
    return base.update(id, await checked(values));
  },

  // Draft → Sent → Accepted / Declined (or back to Draft to change it). Records the day it was sent and decided.
  async setStatus(id: string, status: QuoteStatus): Promise<Quote> {
    const today = todayString();
    const quote = await base.getOne(id);
    const dates =
      status === 'draft'
        ? { sentAt: null, decidedAt: null }
        : status === 'sent'
          ? { sentAt: quote.sentAt ?? today, decidedAt: null }
          : { sentAt: quote.sentAt ?? today, decidedAt: today };
    return base.update(id, { status, ...dates });
  },

  // Refused while a work order's charge lines use its prices (Phase 8f)
  async remove(id: string): Promise<void> {
    const quote = await base.getOne(id);
    await assertNotInUse(quoteNumber(quote), USED_BY.quotes, id, 'Its prices are kept on those charge lines.');
    await base.remove(id);
  },
};
