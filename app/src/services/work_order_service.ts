import { collection, doc, orderBy, runTransaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, currentUserStamp, friendlyError, listWhere } from './firebase/crud';
import type { NewRecord } from './firebase/crud';
import type { WorkOrder } from '../types/work_order_interface';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import { workOrderNumber } from '../functions/work_order_functions';

const base = createCrudService<WorkOrder>('work-orders', {
  label: 'work order',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
});

// Holds the last number used: counters/work-orders → { last: 42 }
const counterRef = doc(db, 'counters', 'work-orders');

export const workOrderService = {
  ...base,

  // Creates the work order and gives it the next number, in one step,
  // so two people creating orders at the same time never get the same number
  async create(data: NewRecord<WorkOrder>): Promise<WorkOrder> {
    try {
      const createdBy = await currentUserStamp();
      return await runTransaction(db, async (transaction) => {
        const counter = await transaction.get(counterRef);
        const number = ((counter.data()?.last as number | undefined) ?? 0) + 1;
        const ref = doc(collection(db, 'work-orders'));
        const now = new Date().toISOString();
        const record: WorkOrder = { ...data, id: ref.id, number, timestamp: { createdAt: now, updatedAt: now }, createdBy };
        transaction.set(counterRef, { last: number }, { merge: true });
        transaction.set(ref, record);
        return record;
      });
    } catch (error) {
      throw friendlyError('create work order', error);
    }
  },

  // Refused while it has batches
  async remove(id: string): Promise<void> {
    const order = await base.getOne(id);
    await assertNotInUse(workOrderNumber(order), USED_BY['work-orders'], id, 'Delete its batches first.');
    await base.remove(id);
  },

  getForClient: (clientId: string) => listForField('clientId', clientId, "load the client's work orders"),
  getForClientJob: (clientJobId: string) => listForField('clientJobId', clientJobId, "load the Client Job's work orders"),
};

// Work orders where one field equals a value, newest first (sorted here, so no extra Firestore index is needed)
async function listForField(field: 'clientId' | 'clientJobId', value: string, action: string): Promise<WorkOrder[]> {
  const orders = await listWhere<WorkOrder>('work-orders', field, value, action);
  return orders.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));
}
