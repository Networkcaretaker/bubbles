import { doc, getDoc, orderBy, runTransaction, writeBatch } from 'firebase/firestore';
import { readInvoices, writePayment } from './payment_service';
import { todayString } from '../functions/quote_functions';
import { db } from './firebase/config';
import { AppError, changedFields, createCrudService, currentUserStamp, friendlyError, listWhere, statusWords, updatedFields } from './firebase/crud';
import { logRecord } from './activity_service';
import type { RecordChanges } from './firebase/crud';
import type { Trip, TripPayment } from '../types/trip_interface';
import type { WorkOrder } from '../types/work_order_interface';
import { sortTrips, tripKindLabel } from '../functions/trip_functions';
import { datesForStatus, workOrderNumber } from '../functions/work_order_functions';

const base = createCrudService<Trip>('logistics', {
  label: 'trip',
  sort: [orderBy('date')],
  activity: { describe: (trip) => (typeof trip.kind === 'string' ? tripKindLabel(trip.kind as Trip['kind']).toLowerCase() : undefined) },
});

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// The changes made valid: when ready (deliveries only) has no day or times; times are "HH:MM" and the window runs
// forwards; km are 0 or more (2 decimals); instructions trimmed.
function checked(trip: Trip, changes: RecordChanges<Trip>): RecordChanges<Trip> {
  const merged = { ...trip, ...changes };
  const result: RecordChanges<Trip> = { ...changes };
  const name = tripKindLabel(trip.kind);
  if (merged.timing === 'when-ready') {
    if (trip.kind === 'collection') throw new AppError('A collection needs a day: “When ready” is only for deliveries.', 'invalid');
    Object.assign(result, { date: null, timeFrom: null, timeTo: null });
  } else {
    if (merged.date !== null && !DAY.test(merged.date)) throw new AppError(`${name}: choose a valid day.`, 'invalid');
    for (const time of [merged.timeFrom, merged.timeTo]) {
      if (time !== null && !TIME.test(time)) throw new AppError(`${name}: times are like 10:00.`, 'invalid');
    }
    if (merged.timeFrom && merged.timeTo && merged.timeFrom >= merged.timeTo) throw new AppError(`${name}: the window must end after it starts.`, 'invalid');
    if (!merged.date && (merged.timeFrom || merged.timeTo)) throw new AppError(`${name}: choose the day for the time window.`, 'invalid');
  }
  if ('km' in changes && changes.km !== null && changes.km !== undefined) {
    if (!Number.isFinite(changes.km) || changes.km < 0) throw new AppError(`${name}: the km must be 0 or more.`, 'invalid');
    result.km = Math.round(changes.km * 100) / 100;
  }
  if ('instructions' in changes) result.instructions = (changes.instructions ?? '').trim();
  return result;
}

export const tripService = {
  ...base,

  // One work order's trips: collection first, then delivery
  // Collections not done yet (Laundry app → Booking In: when each Scheduled order is picked up)
  async getPlannedCollections(): Promise<Trip[]> {
    const planned = await listWhere<Trip>('logistics', 'status', 'planned', 'load the planned trips');
    return planned.filter((trip) => trip.kind === 'collection');
  },

  async getForWorkOrder(workOrderId: string): Promise<Trip[]> {
    return sortTrips(await listWhere<Trip>('logistics', 'workOrderId', workOrderId, "load the work order's trips"));
  },

  // Saves a trip. A delivery's fixed slot is the agreed day, so its day also becomes the work order's due date.
  async update(id: string, changes: RecordChanges<Trip>): Promise<Trip> {
    const trip = await base.getOne(id);
    const clean = checked(trip, changes);
    const now = new Date().toISOString();
    try {
      const write = writeBatch(db);
      write.update(doc(db, 'logistics', id), { ...clean, ...updatedFields(now) });
      const day = { ...trip, ...clean }.date;
      if (trip.kind === 'delivery' && day && day !== trip.date) {
        const orderRef = doc(db, 'work-orders', trip.workOrderId);
        const order = await getDoc(orderRef);
        if (order.exists() && (order.data() as WorkOrder).dueDate !== day) write.update(orderRef, { dueDate: day, ...updatedFields(now) });
      }
      await write.commit();
    } catch (error) {
      throw friendlyError('save trip', error);
    }
    const fields = changedFields(trip as unknown as Record<string, unknown>, clean as Record<string, unknown>);
    if (fields.length) logRecord('update', 'logistics', 'trip', id, tripKindLabel(trip.kind).toLowerCase(), { fields });
    return base.getOne(id);
  },

  // Marks a trip done (9c), with any payment the driver took. The work order moves on with it: a collection makes a
  // Scheduled order Received, a delivery makes it Delivered, recording the date (as when the status is moved by hand).
  //
  // A payment taken (10b, James 2026-11-21) becomes a real payment on the work order's invoice straight away (it can't
  // be more than the invoice still owes). With no invoice yet it stays a note, listed on Payments as "to record".
  async markDone(id: string, payment: Pick<TripPayment, 'method' | 'amount' | 'note'> | null): Promise<Trip> {
    if (payment && !(Number.isFinite(payment.amount) && payment.amount > 0)) throw new AppError('Enter the amount taken, more than €0.', 'invalid');
    const by = (await currentUserStamp()) ?? { uid: '', name: 'Unknown' };
    const now = new Date();
    const at = now.toISOString();
    try {
      const result = await runTransaction(db, async (transaction) => {
        const tripRef = doc(db, 'logistics', id);
        const tripDoc = await transaction.get(tripRef);
        if (!tripDoc.exists()) throw new AppError('This trip doesn’t exist. It may have been deleted.', 'not-found');
        const trip = { ...(tripDoc.data() as Trip), id };
        if (trip.status === 'done') throw new AppError(`This ${tripKindLabel(trip.kind).toLowerCase()} is already done.`, 'invalid');
        const orderRef = doc(db, 'work-orders', trip.workOrderId);
        const orderDoc = await transaction.get(orderRef);
        const order = orderDoc.exists() ? { ...(orderDoc.data() as WorkOrder), id: orderDoc.id } : null;
        const invoices = payment && order?.invoiceId ? await readInvoices(transaction, [order.invoiceId]) : new Map();

        // Writes
        const amount = payment ? Math.round(payment.amount * 100) / 100 : 0;
        const recorded =
          payment && order?.invoiceId
            ? writePayment(
                transaction,
                { clientId: trip.clientId, date: todayString(now), method: payment.method, reference: '', note: payment.note, allocations: [{ invoiceId: order.invoiceId, amount }], tripId: id },
                invoices,
                by,
              )
            : null;
        transaction.update(tripRef, {
          status: 'done',
          doneAt: at,
          doneBy: by,
          payment: payment ? { method: payment.method, amount, note: payment.note.trim(), by, at, paymentId: recorded?.id ?? null } : null,
          ...updatedFields(at),
        });
        if (order) {
          const status = trip.kind === 'collection' ? (order.status === 'scheduled' ? 'received' : null) : order.status === 'delivered' ? null : 'delivered';
          if (status) transaction.update(orderRef, { status, ...datesForStatus(order, status, now), ...updatedFields(at) });
          return { trip, order, status };
        }
        return { trip, order: null, status: null };
      });
      const kind = tripKindLabel(result.trip.kind).toLowerCase();
      logRecord('status', 'logistics', 'trip', id, kind, { detail: result.trip.kind === 'collection' ? 'Collected' : 'Delivered' });
      if (result.order && result.status) {
        logRecord('status', 'work-orders', 'work order', result.order.id, workOrderNumber(result.order), { detail: statusWords(result.status) });
      }
    } catch (error) {
      throw friendlyError('mark the trip done', error);
    }
    return base.getOne(id);
  },

  // Back to planned, e.g. marked done by mistake. The payment note is cleared; the work order's status stays as it is
  // (move it back by hand if needed). Refused while its payment is recorded: delete that payment first.
  async reopen(id: string): Promise<Trip> {
    const trip = await base.getOne(id);
    if (trip.payment?.paymentId) throw new AppError('Its payment has been recorded. Delete the payment first (Billing → Payments), then undo.', 'invalid');
    return base.update(id, { status: 'planned', doneAt: null, doneBy: null, payment: null });
  },

  // Trips belong to their work order: they're added and removed with its logistics choice (workOrderService)
  create: () => Promise.reject(new AppError('Trips are added by choosing Collection, Delivery or Both on the work order.', 'invalid')),
  remove: () => Promise.reject(new AppError('Trips are removed by changing the work order’s collection and delivery choice.', 'invalid')),
};
