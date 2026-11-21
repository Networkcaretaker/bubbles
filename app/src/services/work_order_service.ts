import { collection, doc, getDoc, orderBy, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere } from './firebase/crud';
import type { NewRecord } from './firebase/crud';
import type { ChargeLine, WorkOrder } from '../types/work_order_interface';
import { lineAmount } from '../functions/charge_functions';
import { IVA_RATE } from '../functions/pricing_functions';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import { workOrderNumber } from '../functions/work_order_functions';
import { expectedFromQuote, startableQuotes } from '../functions/quote_functions';
import type { Quote } from '../types/quote_interface';
import type { Client } from '../types/client_interface';
import type { ClientJob } from '../types/client_job_interface';

const base = createCrudService<WorkOrder>('work-orders', {
  label: 'work order',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
});

// Holds the last number used: counters/work-orders → { last: 42 }
const counterRef = doc(db, 'counters', 'work-orders');

export const workOrderService = {
  ...base,

  // Creates the work order and gives it the next number, in one step,
  // so two people creating orders at the same time never get the same number.
  // Started from a quote (8g, `quoteId`): the quote must still be startable for this Client Job; its expected
  // quantities become the expected items, and a one-off quote for the next work order is linked to this one.
  // Its Client Job (if Pending) and client (if Prospect) become Active (8h).
  async create(data: NewRecord<WorkOrder>): Promise<WorkOrder> {
    try {
      const createdBy = await currentUserStamp();
      return await runTransaction(db, async (transaction) => {
        const counter = await transaction.get(counterRef);
        const quoteRef = data.quoteId ? doc(db, 'quotes', data.quoteId) : null;
        const quoteDoc = quoteRef ? await transaction.get(quoteRef) : null;
        const quote = quoteDoc?.exists() ? ({ ...quoteDoc.data(), id: quoteDoc.id } as Quote) : null;
        if (quoteRef && (!quote || !startableQuotes([quote], data.clientId, data.clientJobId).length)) {
          throw new AppError('That quote can’t start this work order: it must be Accepted, not expired, for this client and Client Job, and not used by another work order.', 'invalid');
        }
        // A Pending Client Job and a Prospect client (8h) become Active with their first work order
        const jobRef = doc(db, 'client-jobs', data.clientJobId);
        const clientRef = doc(db, 'clients', data.clientId);
        const [jobDoc, clientDoc] = await Promise.all([transaction.get(jobRef), transaction.get(clientRef)]);
        const number = ((counter.data()?.last as number | undefined) ?? 0) + 1;
        const ref = doc(collection(db, 'work-orders'));
        const now = new Date().toISOString();
        if (jobDoc.exists() && (jobDoc.data() as ClientJob).status === 'pending') transaction.update(jobRef, { status: 'active', 'timestamp.updatedAt': now });
        if (clientDoc.exists() && (clientDoc.data() as Client).status === 'prospect') transaction.update(clientRef, { status: 'active', 'timestamp.updatedAt': now });
        const expected = quote ? expectedFromQuote(quote) : [];
        const record: WorkOrder = {
          ...data,
          ...(expected.length ? { expectedItems: expected } : {}),
          id: ref.id,
          number,
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
        };
        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, record);
        if (quoteRef && quote?.oneOff) transaction.update(quoteRef, { workOrderId: ref.id, 'timestamp.updatedAt': now });
        return record;
      });
    } catch (error) {
      throw friendlyError('create work order', error);
    }
  },

  // Refused while it has batches or a quote on it. The one-off quote it was started from (8g) doesn't block it: that
  // quote goes back to waiting for the next work order.
  async remove(id: string): Promise<void> {
    const order = await base.getOne(id);
    const name = workOrderNumber(order);
    const startQuote = order.quoteId ? await getDoc(doc(db, 'quotes', order.quoteId)) : null;
    const ownQuote = startQuote?.exists() && (startQuote.data() as Quote).oneOff && (startQuote.data() as Quote).workOrderId === id ? startQuote : null;
    const checks = ownQuote ? USED_BY['work-orders'].filter((check) => check.collection !== 'quotes') : USED_BY['work-orders'];
    await assertNotInUse(name, checks, id, 'Delete its batches first.');
    if (ownQuote) {
      const others = (await listWhere<Quote>('quotes', 'workOrderId', id, 'check the quotes on this work order')).filter((quote) => quote.id !== ownQuote.id);
      if (others.length) throw new AppError(`${name} can't be deleted: ${others.length === 1 ? '1 quote uses' : `${others.length} quotes use`} it.`, 'in-use');
      try {
        await updateDoc(ownQuote.ref, { workOrderId: null, 'timestamp.updatedAt': new Date().toISOString() });
      } catch (error) {
        throw friendlyError('release its quote', error);
      }
    }
    await base.remove(id);
  },

  // Stores the work order's charge lines (Phase 8d): the first save confirms them (who and when). Every line needs a
  // description, a quantity above 0 and a price of 0 or more; amounts are worked out here. Locked once invoiced
  // (Phase 10).
  async saveCharges(id: string, lines: ChargeLine[]): Promise<WorkOrder> {
    const clean = lines.map((line) => {
      const description = line.description.trim();
      if (!description) throw new AppError('Every charge line needs a description.', 'invalid');
      if (!(Number.isFinite(line.quantity) && line.quantity > 0)) throw new AppError(`${description}: the quantity must be more than 0.`, 'invalid');
      if (!(Number.isFinite(line.unitPrice) && line.unitPrice >= 0)) throw new AppError(`${description}: the price must be 0 or more.`, 'invalid');
      const quantity = Math.round(line.quantity * 100) / 100;
      const unitPrice = Math.round(line.unitPrice * 100) / 100;
      return { ...line, description, quantity, unitPrice, ivaRate: line.ivaRate ?? IVA_RATE, amount: lineAmount(quantity, unitPrice), changedBy: line.changedBy ?? null };
    });
    if (new Set(clean.map((line) => line.id)).size !== clean.length) throw new AppError('Two charge lines have the same id.', 'invalid');
    const order = await base.getOne(id);
    // Who's saving: the confirmation (first save) and lines changed by hand now (marked with an empty uid)
    const now = { ...((await currentUserStamp()) ?? { uid: '', name: 'Unknown' }), at: new Date().toISOString() };
    const stamped = clean.map((line) => (line.changedBy && !line.changedBy.uid ? { ...line, changedBy: now } : line));
    const quoteIds = [...new Set(stamped.map((line) => line.quoteId).filter((quoteId): quoteId is string => Boolean(quoteId)))];
    return base.update(id, { charges: stamped, chargesConfirmed: order.chargesConfirmed ?? now, quoteIds });
  },

  getForClient: (clientId: string) => listForField('clientId', clientId, "load the client's work orders"),
  getForClientJob: (clientJobId: string) => listForField('clientJobId', clientJobId, "load the Client Job's work orders"),
};

// Work orders where one field equals a value, newest first (sorted here, so no extra Firestore index is needed)
async function listForField(field: 'clientId' | 'clientJobId', value: string, action: string): Promise<WorkOrder[]> {
  const orders = await listWhere<WorkOrder>('work-orders', field, value, action);
  return orders.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));
}
