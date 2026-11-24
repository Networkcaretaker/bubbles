import { collection, doc, getDoc, getDocs, orderBy, query, runTransaction, updateDoc, where, writeBatch } from 'firebase/firestore';
import { tripService } from './trip_service';
import { newTrip, tripKindLabel, tripKindsFor } from '../functions/trip_functions';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere, updatedFields } from './firebase/crud';
import type { NewRecord } from './firebase/crud';
import type { ChargeLine, Logistics, WorkOrder } from '../types/work_order_interface';
import { lineAmount } from '../functions/charge_functions';
import { IVA_RATE } from '../functions/pricing_functions';
import { assertNotInUse } from './firebase/usage';
import { logRecord } from './activity_service';
import { USED_BY } from './relationships';
import { ACTIVE_WORK_ORDER_STATUSES, workOrderNumber } from '../functions/work_order_functions';
import { expectedFromQuote, startableQuotes } from '../functions/quote_functions';
import type { Quote } from '../types/quote_interface';
import type { Client } from '../types/client_interface';
import type { ClientJob } from '../types/client_job_interface';

const base = createCrudService<WorkOrder>('work-orders', {
  label: 'work order',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
  activity: { describe: (order) => workOrderNumber(order as { number?: number }) },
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
      const created = await runTransaction(db, async (transaction) => {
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
        if (jobDoc.exists() && (jobDoc.data() as ClientJob).status === 'pending') transaction.update(jobRef, { status: 'active', ...updatedFields(now) });
        if (clientDoc.exists() && (clientDoc.data() as Client).status === 'prospect') transaction.update(clientRef, { status: 'active', ...updatedFields(now) });
        const expected = quote ? expectedFromQuote(quote) : [];
        const record: WorkOrder = {
          ...data,
          ...(expected.length ? { expectedItems: expected } : {}),
          id: ref.id,
          number,
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };
        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, record);
        // Its collection and / or delivery trips (9b), from the Client Job's address and usual zone
        const job = jobDoc.exists() ? (jobDoc.data() as ClientJob) : null;
        for (const kind of tripKindsFor(record.logistics)) {
          const tripRef = doc(collection(db, 'logistics'));
          transaction.set(tripRef, { ...newTrip(kind, record, job), id: tripRef.id, timestamp: { createdAt: now, updatedAt: now }, createdBy, updatedBy: createdBy });
        }
        if (quoteRef && quote?.oneOff) transaction.update(quoteRef, { workOrderId: ref.id, ...updatedFields(now) });
        return record;
      });
      logRecord('create', 'work-orders', 'work order', created.id, workOrderNumber(created));
      return created;
    } catch (error) {
      throw friendlyError('create work order', error);
    }
  },

  // Refused while it has batches or a quote on it. The one-off quote it was started from (8g) doesn't block it: that
  // quote goes back to waiting for the next work order. Its trips (9b) are deleted with it.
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
        await updateDoc(ownQuote.ref, { workOrderId: null, ...updatedFields() });
      } catch (error) {
        throw friendlyError('release its quote', error);
      }
    }
    // Its trips go with it
    const trips = await tripService.getForWorkOrder(id);
    try {
      const write = writeBatch(db);
      for (const trip of trips) write.delete(doc(db, 'logistics', trip.id));
      write.delete(doc(db, 'work-orders', id));
      await write.commit();
    } catch (error) {
      throw friendlyError('delete work order', error);
    }
    logRecord('delete', 'work-orders', 'work order', id, name);
  },

  // Changes the logistics choice and keeps its trips in step (9b): a trip the new choice needs is added (Client Job
  // address and zone), one it no longer needs is removed. A trip already done can't be removed.
  async setLogistics(id: string, logistics: Logistics): Promise<WorkOrder> {
    const order = await base.getOne(id);
    const trips = await tripService.getForWorkOrder(id);
    const kinds = tripKindsFor(logistics);
    const removed = trips.filter((trip) => !kinds.includes(trip.kind));
    const done = removed.find((trip) => trip.status === 'done');
    if (done) throw new AppError(`The ${tripKindLabel(done.kind).toLowerCase()} is already done, so it can’t be removed.`, 'invalid');
    const added = kinds.filter((kind) => !trips.some((trip) => trip.kind === kind));
    try {
      const jobDoc = added.length ? await getDoc(doc(db, 'client-jobs', order.clientJobId)) : null;
      const job = jobDoc?.exists() ? (jobDoc.data() as ClientJob) : null;
      const now = new Date().toISOString();
      const createdBy = await currentUserStamp();
      const write = writeBatch(db);
      write.update(doc(db, 'work-orders', id), { logistics, ...updatedFields(now) });
      for (const trip of removed) write.delete(doc(db, 'logistics', trip.id));
      for (const kind of added) {
        const tripRef = doc(collection(db, 'logistics'));
        write.set(tripRef, { ...newTrip(kind, order, job), id: tripRef.id, timestamp: { createdAt: now, updatedAt: now }, createdBy, updatedBy: createdBy });
      }
      await write.commit();
    } catch (error) {
      throw friendlyError('save collection and delivery', error);
    }
    if (logistics !== order.logistics) {
      logRecord('update', 'work-orders', 'work order', id, workOrderNumber(order), { fields: ['logistics'] });
    }
    return base.getOne(id);
  },

  // Stores the work order's charge lines (Phase 8d): the first save confirms them (who and when). Every line needs a
  // description, a quantity above 0 and a price of 0 or more; amounts are worked out here. Locked once invoiced
  // (Phase 10a): refused while the work order has an invoice.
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
    if (order.invoiceId) throw new AppError(`The charges are on invoice ${order.invoiceCode ?? ''}. Correct the invoice first to change them.`, 'invalid');
    // Who's saving: the confirmation (first save) and lines changed by hand now (marked with an empty uid)
    const now = { ...((await currentUserStamp()) ?? { uid: '', name: 'Unknown' }), at: new Date().toISOString() };
    const stamped = clean.map((line) => (line.changedBy && !line.changedBy.uid ? { ...line, changedBy: now } : line));
    const quoteIds = [...new Set(stamped.map((line) => line.quoteId).filter((quoteId): quoteId is string => Boolean(quoteId)))];
    return base.update(id, { charges: stamped, chargesConfirmed: order.chargesConfirmed ?? now, quoteIds });
  },

  getForClient: (clientId: string) => listForField('clientId', clientId, "load the client's work orders"),
  getForClientJob: (clientJobId: string) => listForField('clientJobId', clientJobId, "load the Client Job's work orders"),

  // Only the work orders not handed back yet: stays small however many finished orders build up
  async getActive(): Promise<WorkOrder[]> {
    try {
      const snapshot = await getDocs(query(collection(db, 'work-orders'), where('status', 'in', ACTIVE_WORK_ORDER_STATUSES)));
      return snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as WorkOrder);
    } catch (error) {
      throw friendlyError('load the active work orders', error);
    }
  },
};

// Work orders where one field equals a value, newest first (sorted here, so no extra Firestore index is needed)
async function listForField(field: 'clientId' | 'clientJobId', value: string, action: string): Promise<WorkOrder[]> {
  const orders = await listWhere<WorkOrder>('work-orders', field, value, action);
  return orders.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));
}
