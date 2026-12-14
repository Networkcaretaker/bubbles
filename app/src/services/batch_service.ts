import { collection, doc, getDocs, orderBy, query, runTransaction, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, listWhere, updatedFields } from './firebase/crud';
import type { RecordChanges } from './firebase/crud';
import type { Batch, BatchItemLine, BatchQueue, BatchService, BatchStatus, SubBatchReason } from '../types/batch_interface';
import type { WorkOrder } from '../types/work_order_interface';
import type { Outsourcing } from '../types/outsourcing_interface';
import {
  BATCH_STATUS_OPTIONS,
  isActiveBatch,
  batchLabel,
  fullLines,
  itemIdsOf,
  totalsByItem,
  moveItems,
  workedOutServices,
  serviceIdsOf,
  sortBatches,
  subBatchReasonLabel,
  subBatchStartStatus,
  reopenedStatus,
  returnBlocked,
  workOrderStatusFromBatches,
  queuePosition,
  QUEUE_STATUS,
} from '../functions/batch_functions';
import type { LineMove } from '../functions/batch_functions';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import { datesForStatus, workOrderNumber } from '../functions/work_order_functions';
import { logRecord } from './activity_service';
import { statusWords } from './firebase/crud';

const base = createCrudService<Batch>('batches', {
  label: 'batch',
  labelPlural: 'batches',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
  activity: { describe: (batch) => batchLabel(batch as unknown as Batch) },
});

// What staff fill in when adding a batch; the rest is set here
export type NewBatch = Pick<Batch, 'workOrderId' | 'name' | 'colour' | 'bagNumbers' | 'loads' | 'weightKg' | 'tag'> & Partial<Pick<Batch, 'chargeBy'>>;

const newLineId = () => crypto.randomUUID();

// The kept-in-step id lists for a batch's lines and services
const idsFor = (lines: BatchItemLine[], services: BatchService[]) => ({ itemIds: itemIdsOf(lines), serviceIds: serviceIdsOf(services, lines) });

// A batch's lines with its worked-out services and the id lists (Phase 8b: services always follow the lines)
export function linesAndServices(batch: Pick<Batch, 'chargeBy' | 'extraServices' | 'parentBatchId'>, lines: BatchItemLine[]) {
  const services = workedOutServices({ ...batch, itemLines: lines });
  return { itemLines: lines, services, ...idsFor(lines, services) };
}

// Reads the batch, lets `change` return its new lines, and saves them with the services worked out again, all in
// one transaction, so two people adding lines at the same moment don't overwrite each other
async function changeLines(batchId: string, action: string, change: (lines: BatchItemLine[]) => BatchItemLine[]) {
  try {
    const batch = await runTransaction(db, async (transaction) => {
      const ref = doc(db, 'batches', batchId);
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new AppError('This batch no longer exists. It may have been deleted.', 'not-found');
      const batch = snap.data() as Batch;
      const lines = change(batch.itemLines ?? []);
      if (batch.status === 'at-vendor' && countsOf(lines) !== countsOf(batch.itemLines ?? [])) {
        throw new AppError('These items are at the vendor, so they can’t be added to, changed or removed. Use Back from vendor when they come back.', 'in-use');
      }
      // A Split main batch (every item split off) getting items again is back to Counted (James, 2026-12-07)
      const reopened = batch.status === 'split' && lines.length > 0 ? { status: 'counted' as const } : {};
      transaction.update(ref, { ...linesAndServices(batch, lines), ...reopened, ...updatedFields() });
      return batch;
    });
    logRecord('update', 'batches', 'batch', batchId, batchLabel(batch), { fields: ['item lines'] });
  } catch (error) {
    throw friendlyError(action, error);
  }
}

// While a batch is out (or about to go) its outsourcing record says what's with the vendor, so its items and status only
// change through it (James, 2026-12-14): Back from vendor, or Cancel sending
async function assertNotWithVendor(batchId: string, includePlanned: boolean) {
  const records = await listWhere<Outsourcing>('outsourcing', 'batchId', batchId, "check the batch's outsourcing");
  if (records.some((record) => record.status === 'sent' || record.status === 'returned')) {
    throw new AppError('This batch is at the vendor. Use Back from vendor in its Outsourcing section when it comes back.', 'in-use');
  }
  if (includePlanned && records.some((record) => record.status === 'to-send')) {
    throw new AppError('This batch is set to go to a vendor. Cancel sending it first, in its Outsourcing section.', 'in-use');
  }
}

// Which items and how many, in any order: the part of the lines that can't change while they're at the vendor
const countsOf = (lines: BatchItemLine[]) => lines.map((line) => [line.id, line.itemId, line.size ?? '', line.quantity].join('|')).sort().join();

// moveItems() with its messages turned into app errors
function tryMove(from: BatchItemLine[], to: BatchItemLine[], moves: LineMove[]) {
  try {
    return moveItems(from, to, moves, newLineId);
  } catch (error) {
    throw new AppError((error as Error).message, 'invalid');
  }
}

const lineNotFound = () => new AppError('That item line no longer exists. Someone may have removed it.', 'not-found');

export const batchService = {
  ...base,

  // A work order's batches, B1 first, each followed by its sub-batches (B1.1, B1.2…)
  async getForWorkOrder(workOrderId: string): Promise<Batch[]> {
    return sortBatches(await listWhere<Batch>('batches', 'workOrderId', workOrderId, "load the work order's batches"));
  },

  // Batches not Ready (or rejoined) yet (Laundry app → Batches): one query on status, no index needed, and it stays
  // small however many finished batches build up
  async getActive(): Promise<Batch[]> {
    try {
      const statuses = BATCH_STATUS_OPTIONS.map((option) => option.value).filter((status) => isActiveBatch({ status }));
      const snapshot = await getDocs(query(collection(db, 'batches'), where('status', 'in', statuses)));
      return sortBatches(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as Batch));
    } catch (error) {
      throw friendlyError('load the active batches', error);
    }
  },

  // Batches still being sorted (Laundry app → Inspection → Continue an order): one query on status, no index needed
  async getSorting(): Promise<Batch[]> {
    return listWhere<Batch>('batches', 'status', 'sorting', 'load the batches being sorted');
  },

  // Puts a batch in a machine's queue (James, 2026-12-07): Wash queue (or Dry queue), with the machine, program,
  // recipe, products and loads; the batch's loads follow. Starting the step later uses these and clears them.
  async addToQueue(batchId: string, queue: Omit<BatchQueue, 'queuedAt' | 'queuedBy'>): Promise<Batch> {
    if (!queue.machineId && queue.kind !== 'pack') throw new AppError('Choose the machine.', 'invalid');
    if (!Number.isInteger(queue.loads) || queue.loads < 1) throw new AppError('Loads must be a whole number, 1 or more.', 'invalid');
    const queuedBy = await currentUserStamp();
    return batchService.update(batchId, {
      status: QUEUE_STATUS[queue.kind],
      loads: queue.loads,
      ...(queue.kind === 'wash' || queue.kind === 'dry' ? { backFromVendor: null } : {}),
      queue: { ...queue, queuedAt: new Date().toISOString(), queuedBy: queuedBy ?? null, position: Date.now() },
    });
  },

  // Swaps two batches' places in a machine's queue (James, 2026-12-08): moving one up or down
  // The packing queue passes the places it shows (positions), as some of its batches have no queue place yet: they're
  // given one (James, 2026-12-09).
  async swapQueue(a: Pick<Batch, 'id' | 'queue'>, b: Pick<Batch, 'id' | 'queue'>, positions?: [number, number]): Promise<void> {
    const [first, second] = positions ?? [queuePosition(a), queuePosition(b)];
    const place = (batch: Pick<Batch, 'queue'>, position: number) =>
      batch.queue
        ? { 'queue.position': position }
        : { queue: { kind: 'pack', machineId: '', machineProgram: '', washProgramId: null, products: [], loads: 1, queuedAt: new Date().toISOString(), position, from: null } };
    try {
      const write = writeBatch(db);
      const now = new Date().toISOString();
      write.update(doc(db, 'batches', a.id), { ...place(a, second), ...updatedFields(now) });
      write.update(doc(db, 'batches', b.id), { ...place(b, first === second ? first + 1 : first), ...updatedFields(now) });
      await write.commit();
    } catch (error) {
      throw friendlyError('change the queue order', error);
    }
  },

  // Moves a queued batch to another machine, at the end of its queue (James, 2026-12-08). The cycle is the machine's
  // own, so it's kept only when the new machine has a program of that name.
  async moveQueue(batchId: string, move: Pick<BatchQueue, 'machineId' | 'machineProgram' | 'washProgramId' | 'products'>): Promise<void> {
    try {
      const write = writeBatch(db);
      write.update(doc(db, 'batches', batchId), {
        'queue.machineId': move.machineId,
        'queue.machineProgram': move.machineProgram,
        'queue.washProgramId': move.washProgramId,
        'queue.products': move.products,
        'queue.position': Date.now(),
        ...updatedFields(),
      });
      await write.commit();
    } catch (error) {
      throw friendlyError('move the batch to the other machine', error);
    }
  },

  // Takes a batch out of its queue: back to Counted (a wash queue) or Washed (a dry queue)
  // The packing queue: back to where it was queued from (Dried or Ironed)
  async removeFromQueue(batch: Pick<Batch, 'id' | 'status'> & Partial<Pick<Batch, 'queue'>>): Promise<Batch> {
    if (batch.queue?.from) return batchService.update(batch.id, { status: batch.queue.from, queue: null });
    return batchService.update(batch.id, { status: batch.status === 'iron-queue' ? 'ready-to-iron' : batch.status === 'dry-queue' ? 'washed' : 'counted', queue: null });
  },

  // Every batch at one status (Inspection → Counted, Outsourcing: James, 2026-12-07): one query, no index needed
  async getWithStatus(status: BatchStatus): Promise<Batch[]> {
    return sortBatches(await listWhere<Batch>('batches', 'status', status, 'load the batches'));
  },

  // Copy a previous work order: makes the same batches (name, colour, loads, services, item lines with last time's
  // quantities, including items that were away in sub-batches) and sets the expected items from them. Staff then
  // confirm or change the counts. Only onto a work order with no batches yet. One transaction.
  async copyFrom(targetOrderId: string, sourceOrderId: string): Promise<Batch[]> {
    if (targetOrderId === sourceOrderId) throw new AppError('Choose a different work order to copy from.', 'invalid');
    const [existing, sourceBatches] = await Promise.all([batchService.getForWorkOrder(targetOrderId), batchService.getForWorkOrder(sourceOrderId)]);
    if (existing.length > 0) throw new AppError('This work order already has batches. Copying only works before any are added.', 'invalid');
    const mains = sourceBatches.filter((batch) => !batch.parentBatchId);
    if (mains.length === 0) throw new AppError('That work order has no batches to copy.', 'invalid');
    try {
      const createdBy = await currentUserStamp();
      let orderName = '';
      const copied = await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'work-orders', targetOrderId);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new AppError('This work order no longer exists. It may have been deleted.', 'not-found');
        const order = orderSnap.data() as WorkOrder;
        orderName = workOrderNumber(order);
        const now = new Date().toISOString();
        let number = order.lastBatchNumber ?? 0;
        const created: Batch[] = mains.map((source) => {
          const lines = fullLines(source, sourceBatches).map((line) => ({ ...line, id: newLineId() }));
          const charging = { chargeBy: source.chargeBy ?? 'load', extraServices: source.extraServices ?? [] } as const;
          const ref = doc(collection(db, 'batches'));
          number += 1;
          const batch: Batch = {
            id: ref.id,
            workOrderId: targetOrderId,
            clientId: order.clientId,
            clientJobId: order.clientJobId,
            number,
            name: source.name,
            status: 'sorting',
            colour: source.colour ?? null,
            bagNumbers: [], // This time's bags may differ
            loads: source.loads ?? null,
            weightKg: null, // Weighed each time
            tag: '',
            ...charging,
            ...linesAndServices(charging, lines),
            notes: [],
            timestamp: { createdAt: now, updatedAt: now },
            createdBy,
            updatedBy: createdBy,
          };
          transaction.set(ref, batch);
          return batch;
        });
        const orderChanges: Partial<WorkOrder> = {
          lastBatchNumber: number,
          expectedItems: totalsByItem(created.flatMap((batch) => batch.itemLines)),
          copiedFromId: sourceOrderId,
        };
        const status = workOrderStatusFromBatches(order.status, ['sorting']);
        if (status) Object.assign(orderChanges, { status, ...datesForStatus(order, status) });
        transaction.update(orderRef, { ...orderChanges, ...updatedFields(now) });
        return created;
      });
      logRecord('other', 'work-orders', 'work order', targetOrderId, orderName, { detail: `Copied ${copied.length === 1 ? '1 batch' : `${copied.length} batches`} into` });
      return copied;
    } catch (error) {
      throw friendlyError('copy the batches', error);
    }
  },

  // Moves items off a batch into a new sub-batch. From a sub-batch, the new one still belongs to the main batch
  // (one level only) and records where it was split from. One transaction, so the counts always add up.
  async splitOff(sourceId: string, moves: LineMove[], { reason, name }: { reason: SubBatchReason; name: string }): Promise<Batch> {
    try {
      await assertNotWithVendor(sourceId, true);
      const createdBy = await currentUserStamp();
      const created = await runTransaction(db, async (transaction) => {
        const sourceRef = doc(db, 'batches', sourceId);
        const sourceSnap = await transaction.get(sourceRef);
        if (!sourceSnap.exists()) throw new AppError('This batch no longer exists. It may have been deleted.', 'not-found');
        const source = sourceSnap.data() as Batch;
        const mainRef = doc(db, 'batches', source.parentBatchId ?? sourceId);
        const main = source.parentBatchId ? ((await transaction.get(mainRef)).data() as Batch | undefined) : source;
        if (!main) throw new AppError('The main batch no longer exists.', 'not-found');

        const result = tryMove(source.itemLines ?? [], [], moves);
        const subNumber = (main.lastSubNumber ?? 0) + 1;
        const ref = doc(collection(db, 'batches'));
        const now = new Date().toISOString();
        const sub: Batch = {
          id: ref.id,
          workOrderId: source.workOrderId,
          clientId: source.clientId,
          clientJobId: source.clientJobId,
          number: main.number,
          subNumber,
          parentBatchId: mainRef.id,
          splitFromId: source.parentBatchId ? sourceId : null,
          reason,
          name: name.trim() || subBatchReasonLabel(reason),
          status: subBatchStartStatus(reason, source.status),
          ...(source.backFromVendor && reason !== 'rewash' && reason !== 'stain-treatment' ? { backFromVendor: source.backFromVendor } : {}),
          colour: source.colour ?? null,
          bagNumbers: source.bagNumbers ?? [],
          loads: null,
          weightKg: null,
          tag: '',
          chargeBy: source.chargeBy ?? 'load',
          extraServices: [],
          ...linesAndServices({ parentBatchId: mainRef.id }, result.to),
          notes: [],
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };
        transaction.set(ref, sub);
        // A main batch with every item split off becomes Split (James, 2026-12-07): its sub-batches are the work now
        const emptied = !source.parentBatchId && result.from.length === 0 ? { status: 'split' as const } : {};
        transaction.update(sourceRef, { ...linesAndServices(source, result.from), ...emptied, ...updatedFields(now) });
        transaction.update(mainRef, { lastSubNumber: subNumber, ...updatedFields(now) });
        return sub;
      });
      logRecord('create', 'batches', 'sub-batch', created.id, batchLabel(created));
      await batchService.syncWorkOrder(created.workOrderId);
      return created;
    } catch (error) {
      throw friendlyError('split off the items', error);
    }
  },

  // Moves items from a sub-batch back to its main batch. When nothing is left, the sub-batch becomes Rejoined
  // (kept as history).
  async returnItems(subId: string, moves: LineMove[]): Promise<void> {
    let workOrderId = '';
    let subName = '';
    try {
      await assertNotWithVendor(subId, true);
      await runTransaction(db, async (transaction) => {
        const subRef = doc(db, 'batches', subId);
        const subSnap = await transaction.get(subRef);
        if (!subSnap.exists()) throw new AppError('This sub-batch no longer exists. It may have been deleted.', 'not-found');
        const sub = subSnap.data() as Batch;
        if (!sub.parentBatchId) throw new AppError('Only a sub-batch can return items to its main batch.', 'invalid');
        const mainRef = doc(db, 'batches', sub.parentBatchId);
        const mainSnap = await transaction.get(mainRef);
        if (!mainSnap.exists()) throw new AppError('The main batch no longer exists.', 'not-found');
        const main = mainSnap.data() as Batch;
        workOrderId = sub.workOrderId;
        subName = batchLabel(sub);

        const blocked = returnBlocked(sub, main);
        if (blocked) throw new AppError(blocked, 'in-use');
        const result = tryMove(sub.itemLines ?? [], main.itemLines ?? [], moves);
        // Kept on the sub-batch, so it still shows what was in it once it's empty (James, 2026-12-14)
        const returned = (sub.itemLines ?? []).flatMap((line) => {
          const quantity = moves.filter((move) => move.lineId === line.id).reduce((sum, move) => sum + move.quantity, 0);
          return quantity > 0 ? [{ ...line, quantity }] : [];
        });
        const now = new Date().toISOString();
        const empty = result.from.length === 0;
        transaction.update(subRef, {
          ...linesAndServices(sub, result.from),
          returnedLines: [...(sub.returnedLines ?? []), ...returned],
          ...(empty ? { status: 'rejoined' } : {}),
          ...updatedFields(now),
        });
        // Items back in a Split main batch: it's Counted again (James, 2026-12-07), or, back from a vendor, where they
        // are: Dried, Ready to iron… (2026-12-14). Clean items joining a Dried batch don't send it to ironing.
        const reopened =
          main.status === 'split'
            ? { status: reopenedStatus(sub), ...(sub.backFromVendor ? { backFromVendor: sub.backFromVendor } : {}) }
            : sub.backFromVendor && main.status === 'dried'
              ? { backFromVendor: { ironing: false } }
              : {};
        transaction.update(mainRef, { ...linesAndServices(main, result.to), ...reopened, ...updatedFields(now) });
      });
    } catch (error) {
      throw friendlyError('return the items', error);
    }
    logRecord('other', 'batches', 'sub-batch', subId, subName, { detail: 'Returned items from' });
    await batchService.syncWorkOrder(workOrderId);
  },

  // Adds the batch with the work order's next batch number, in one transaction. A Received (or Ready) order moves
  // to Processing, since the new batch isn't ready yet.
  async create(data: NewBatch): Promise<Batch> {
    try {
      const createdBy = await currentUserStamp();
      const added = await runTransaction(db, async (transaction) => {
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
          chargeBy: data.chargeBy ?? 'load',
          extraServices: [],
          services: [],
          itemIds: [],
          serviceIds: [],
          notes: [],
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        };
        transaction.set(ref, batch);
        const orderChanges: Partial<WorkOrder> = { lastBatchNumber: number };
        const status = workOrderStatusFromBatches(order.status, ['sorting']);
        if (status) Object.assign(orderChanges, { status, ...datesForStatus(order, status) });
        transaction.update(orderRef, { ...orderChanges, ...updatedFields(now) });
        return batch;
      });
      logRecord('create', 'batches', 'batch', added.id, batchLabel(added));
      return added;
    } catch (error) {
      throw friendlyError('add the batch', error);
    }
  },

  // Keeps the services worked out and the id lists in step (services themselves can't be set directly), and the work
  // order's status when the batch's status changes
  async update(id: string, changes: RecordChanges<Batch>): Promise<Batch> {
    const { services: _ignored, ...rest } = changes;
    void _ignored;
    let saved: RecordChanges<Batch> = rest;
    if (changes.status) {
      const { status } = await base.getOne(id);
      if (status !== changes.status && changes.status === 'at-vendor') throw new AppError('Use Send to vendor in the batch’s Outsourcing section: it records what went and when.', 'invalid');
      if (status !== changes.status && status === 'at-vendor') await assertNotWithVendor(id, false);
    }
    if (rest.itemLines || rest.chargeBy || rest.extraServices) {
      const current = await base.getOne(id);
      saved = { ...rest, ...linesAndServices({ ...current, ...rest }, rest.itemLines ?? current.itemLines ?? []) };
    }
    const batch = await base.update(id, saved);
    if (changes.status) await batchService.syncWorkOrder(batch.workOrderId);
    return batch;
  },

  // A main batch with sub-batches, or a sub-batch still holding items, can't be deleted
  async remove(id: string): Promise<void> {
    const batch = await base.getOne(id);
    if (batch.parentBatchId && (batch.itemLines ?? []).length > 0) {
      throw new AppError(`${batchLabel(batch)} still has items. Return them to the main batch first.`, 'in-use');
    }
    await assertNotInUse(batchLabel(batch), USED_BY.batches, id, 'Delete those first.');
    await base.remove(id);
    await batchService.syncWorkOrder(batch.workOrderId);
  },

  // Moves the work order to Processing / Ready to match its batches (see workOrderStatusFromBatches)
  async syncWorkOrder(workOrderId: string): Promise<void> {
    try {
      const moved = await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'work-orders', workOrderId);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) return null;
        const order = orderSnap.data() as WorkOrder;
        const batches = await batchService.getForWorkOrder(workOrderId);
        const status = workOrderStatusFromBatches(order.status, batches.map((batch) => batch.status));
        if (!status) return null;
        transaction.update(orderRef, { status, ...datesForStatus(order, status), ...updatedFields() });
        return { name: workOrderNumber(order), status };
      });
      if (moved) logRecord('status', 'work-orders', 'work order', workOrderId, moved.name, { detail: statusWords(moved.status) });
    } catch (error) {
      throw friendlyError("update the work order's status", error);
    }
  },

  // ---------- Item lines ----------

  // Adds a line; the batch's services follow (e.g. its first towel brings Wash & Dry in the load)
  addItemLine: (batchId: string, line: Omit<BatchItemLine, 'id'>) =>
    changeLines(batchId, 'add the item line', (lines) => [
      ...lines,
      { ...line, loadServiceIds: line.loadServiceIds ?? [], group: line.group?.trim() ?? '', description: line.description?.trim() ?? '', id: newLineId() },
    ]),

  // Adds several lines in one save, e.g. all of an item set's items
  addItemLines: (batchId: string, newLines: Omit<BatchItemLine, 'id'>[]) =>
    changeLines(batchId, 'add the item lines', (lines) => [
      ...lines,
      ...newLines.map((line) => ({ ...line, loadServiceIds: line.loadServiceIds ?? [], group: line.group?.trim() ?? '', description: line.description?.trim() ?? '', id: newLineId() })),
    ]),

  updateItemLine: (batchId: string, lineId: string, changes: Partial<Omit<BatchItemLine, 'id'>>) =>
    changeLines(batchId, 'save the item line', (lines) => {
      if (!lines.some((line) => line.id === lineId)) throw lineNotFound();
      const group = changes.group !== undefined ? { group: changes.group.trim() } : {};
      const description = changes.description !== undefined ? { description: changes.description.trim() } : {};
      return lines.map((line) => (line.id === lineId ? { ...line, ...changes, ...group, ...description } : line));
    }),

  // Removing the last line that needs a service removes it from the batch too
  removeItemLine: (batchId: string, lineId: string) =>
    changeLines(batchId, 'remove the item line', (lines) => {
      if (!lines.some((line) => line.id === lineId)) throw lineNotFound();
      return lines.filter((line) => line.id !== lineId);
    }),
};
