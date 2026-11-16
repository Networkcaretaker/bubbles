import { collection, doc, orderBy, runTransaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere } from './firebase/crud';
import type { RecordChanges } from './firebase/crud';
import type { Batch, BatchItemLine, BatchService } from '../types/batch_interface';
import type { WorkOrder } from '../types/work_order_interface';
import { itemIdsOf, mergeBatchServices, serviceIdsOf, workOrderStatusFromBatches } from '../functions/batch_functions';
import { datesForStatus } from '../functions/work_order_functions';

const base = createCrudService<Batch>('batches', {
  label: 'batch',
  labelPlural: 'batches',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
});

// What staff fill in when adding a batch; the rest is set here
export type NewBatch = Pick<Batch, 'workOrderId' | 'name' | 'colour' | 'bagNumbers' | 'loads' | 'weightKg' | 'tag'>;

const newLineId = () => crypto.randomUUID();

// The kept-in-step id lists for a batch's lines and services
const idsFor = (lines: BatchItemLine[], services: BatchService[]) => ({ itemIds: itemIdsOf(lines), serviceIds: serviceIdsOf(services, lines) });

// Reads the batch, lets `change` return its new lines and services, and saves them, all in one transaction,
// so two people adding lines at the same moment don't overwrite each other
async function changeLines(
  batchId: string,
  action: string,
  change: (lines: BatchItemLine[], services: BatchService[]) => { lines: BatchItemLine[]; services: BatchService[] },
) {
  try {
    await runTransaction(db, async (transaction) => {
      const ref = doc(db, 'batches', batchId);
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new AppError('This batch no longer exists. It may have been deleted.', 'not-found');
      const batch = snap.data() as Batch;
      const { lines, services } = change(batch.itemLines ?? [], batch.services ?? []);
      transaction.update(ref, { itemLines: lines, services, ...idsFor(lines, services), 'timestamp.updatedAt': new Date().toISOString() });
    });
  } catch (error) {
    throw friendlyError(action, error);
  }
}

const lineNotFound = () => new AppError('That item line no longer exists. Someone may have removed it.', 'not-found');

export const batchService = {
  ...base,

  // A work order's batches, B1 first
  async getForWorkOrder(workOrderId: string): Promise<Batch[]> {
    const batches = await listWhere<Batch>('batches', 'workOrderId', workOrderId, "load the work order's batches");
    return batches.sort((a, b) => a.number - b.number);
  },

  // Adds the batch with the work order's next batch number, in one transaction. A Received (or Ready) order moves
  // to Processing, since the new batch isn't ready yet.
  async create(data: NewBatch): Promise<Batch> {
    try {
      const createdBy = await currentUserStamp();
      return await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'work-orders', data.workOrderId);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new AppError('This work order no longer exists. It may have been deleted.', 'not-found');
        const order = orderSnap.data() as WorkOrder;
        const number = (order.lastBatchNumber ?? 0) + 1;
        const ref = doc(collection(db, 'batches'));
        const now = new Date().toISOString();
        const batch: Batch = {
          workOrderId: data.workOrderId,
          name: data.name.trim(),
          colour: data.colour ?? null,
          bagNumbers: data.bagNumbers ?? [],
          loads: data.loads ?? null,
          weightKg: data.weightKg ?? null,
          tag: data.tag?.trim() ?? '',
          id: ref.id,
          clientId: order.clientId,
          clientJobId: order.clientJobId,
          number,
          status: 'sorting',
          itemLines: [],
          services: [],
          itemIds: [],
          serviceIds: [],
          notes: [],
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
        };
        transaction.set(ref, batch);
        const orderChanges: Partial<WorkOrder> = { lastBatchNumber: number };
        const status = workOrderStatusFromBatches(order.status, ['sorting']);
        if (status) Object.assign(orderChanges, { status, ...datesForStatus(order, status) });
        transaction.update(orderRef, { ...orderChanges, 'timestamp.updatedAt': now });
        return batch;
      });
    } catch (error) {
      throw friendlyError('add the batch', error);
    }
  },

  // Keeps the id lists in step, and the work order's status when the batch's status changes
  async update(id: string, changes: RecordChanges<Batch>): Promise<Batch> {
    let saved = changes;
    if (changes.itemLines || changes.services) {
      const current = await base.getOne(id);
      saved = { ...changes, ...idsFor(changes.itemLines ?? current.itemLines, changes.services ?? current.services) };
    }
    const batch = await base.update(id, saved);
    if (changes.status) await batchService.syncWorkOrder(batch.workOrderId);
    return batch;
  },

  async remove(id: string): Promise<void> {
    const batch = await base.getOne(id);
    await base.remove(id);
    await batchService.syncWorkOrder(batch.workOrderId);
  },

  // Moves the work order to Processing / Ready to match its batches (see workOrderStatusFromBatches)
  async syncWorkOrder(workOrderId: string): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'work-orders', workOrderId);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) return;
        const order = orderSnap.data() as WorkOrder;
        const batches = await batchService.getForWorkOrder(workOrderId);
        const status = workOrderStatusFromBatches(order.status, batches.map((batch) => batch.status));
        if (!status) return;
        transaction.update(orderRef, { status, ...datesForStatus(order, status), 'timestamp.updatedAt': new Date().toISOString() });
      });
    } catch (error) {
      throw friendlyError("update the work order's status", error);
    }
  },

  // ---------- Item lines ----------

  // Adds a line, and any batch services from the item's default process the batch doesn't have yet
  addItemLine: (batchId: string, line: Omit<BatchItemLine, 'id'>, batchServices: BatchService[] = []) =>
    changeLines(batchId, 'add the item line', (lines, services) => ({
      lines: [...lines, { ...line, group: line.group?.trim() ?? '', id: newLineId() }],
      services: mergeBatchServices(services, batchServices),
    })),

  updateItemLine: (batchId: string, lineId: string, changes: Partial<Omit<BatchItemLine, 'id'>>) =>
    changeLines(batchId, 'save the item line', (lines, services) => {
      if (!lines.some((line) => line.id === lineId)) throw lineNotFound();
      const group = changes.group !== undefined ? { group: changes.group.trim() } : {};
      return { lines: lines.map((line) => (line.id === lineId ? { ...line, ...changes, ...group } : line)), services };
    }),

  removeItemLine: (batchId: string, lineId: string) =>
    changeLines(batchId, 'remove the item line', (lines, services) => {
      if (!lines.some((line) => line.id === lineId)) throw lineNotFound();
      return { lines: lines.filter((line) => line.id !== lineId), services };
    }),
};
