import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, friendlyError, updatedFields } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { batchService } from './batch_service';
import { serviceService } from './service_service';
import { batchLabel, driedStatus } from '../functions/batch_functions';
import type { ProcessStep } from '../types/process_step_interface';
import { BATCH_STATUS_FOR_STEP, sortSteps, stepNeedsEquipment, stepTypeLabel } from '../functions/process_step_functions';

const base = createCrudService<ProcessStep>('process-steps', {
  label: 'process step',
  sort: [orderBy('startedAt', 'desc')], // Newest first
  activity: { describe: (s) => (typeof s.type === 'string' ? s.type.replace('-', ' ') : undefined) },
});

// What a new step is made from; the id lists are filled in here
export type NewStep = Omit<NewRecord<ProcessStep>, 'batchIds' | 'productIds'>;

const idsFor = (step: Pick<ProcessStep, 'batches' | 'products'>) => ({
  batchIds: [...new Set(step.batches.map((entry) => entry.batchId))],
  productIds: [...new Set(step.products.map((entry) => entry.productId).filter(Boolean))],
});

// Throws a clear message when a step can't be saved as it is
function validate(step: Pick<ProcessStep, 'type' | 'machineIds' | 'batches' | 'startedAt' | 'endedAt'>) {
  if (step.batches.length === 0) throw new AppError('Choose at least one batch.', 'invalid');
  if (stepNeedsEquipment(step.type) && step.machineIds.length === 0) {
    throw new AppError(`Choose the ${step.type === 'iron' ? 'iron' : 'machine'} used for the ${stepTypeLabel(step.type).toLowerCase()}.`, 'invalid');
  }
  if (!step.startedAt) throw new AppError('Enter when it started.', 'invalid');
  if (step.endedAt && step.endedAt < step.startedAt) throw new AppError('It can’t finish before it started.', 'invalid');
}

export const processStepService = {
  ...base,

  // Records the step and moves its batches on (wash → Washing, dry → Drying…), then lets each work order follow.
  // A wash (or dry) logged as already finished moves them straight to Washed (Dried) (James, 2026-12-08).
  async start(data: NewStep): Promise<ProcessStep> {
    validate(data);
    for (const entry of data.batches) {
      const batch = await batchService.getOne(entry.batchId);
      if (batch.status === 'at-vendor') throw new AppError(`${batchLabel(batch)} is at the vendor. Check it back in first.`, 'in-use');
    }
    const step = await base.create({ ...data, note: data.note.trim(), ...idsFor(data) });
    await processStepService.moveBatches(step);
    if (step.endedAt) await processStepService.markDone(step);
    return step;
  },

  // A wash, dry or iron has finished (James, 2026-12-08): its batches still at Washing move on to Washed (ready for a
  // dry queue); still at Drying (or Hang drying), to Ready to iron when it needs ironing, else Dried (James,
  // 2026-12-09), unless another dry or hang dry of theirs is still running (a batch can dry in several loads); still at
  // Ironing, to Ironed. Batches that have moved on already are left alone. Treatment
  // steps change nothing.
  async markDone(step: Pick<ProcessStep, 'id' | 'type' | 'batches'>): Promise<void> {
    const from = step.type === 'wash' ? 'washing' : step.type === 'dry' || step.type === 'hang-dry' ? 'drying' : step.type === 'iron' ? 'ironing' : null;
    if (!from) return;
    const to = from === 'washing' ? 'washed' : from === 'drying' ? 'dried' : 'ironed';
    try {
      const serviceById = from === 'drying' ? new Map((await serviceService.getAll()).map((service) => [service.id, service])) : new Map();
      const stillDrying = new Set(
        from === 'drying'
          ? (await processStepService.getRunning())
              .filter((other) => other.id !== step.id && (other.type === 'dry' || other.type === 'hang-dry'))
              .flatMap((other) => other.batches.map((entry) => entry.batchId))
          : [],
      );
      const write = writeBatch(db);
      const now = new Date().toISOString();
      let changed = 0;
      for (const entry of step.batches) {
        if (stillDrying.has(entry.batchId)) continue;
        const batch = await batchService.getOne(entry.batchId).catch(() => null);
        // Drying covers Hang drying too (and batches hung before that status, still at Drying)
        if (!batch || (batch.status !== from && !(from === 'drying' && batch.status === 'hang-drying'))) continue;
        write.update(doc(db, 'batches', entry.batchId), { status: from === 'drying' ? driedStatus(batch, serviceById) : to, ...updatedFields(now) });
        changed += 1;
      }
      if (changed) await write.commit();
    } catch (error) {
      throw friendlyError(`move the batches to ${from === 'drying' ? 'Dried or Ready to iron' : to.charAt(0).toUpperCase() + to.slice(1)}`, error);
    }
  },

  // Sets the step's batches to the status for its type, and updates their work orders (e.g. a re-wash moves a Ready
  // order back to Processing). A batch that was waiting in a queue leaves it (James, 2026-12-07).
  async moveBatches(step: Pick<ProcessStep, 'type' | 'batches'>): Promise<void> {
    const status = BATCH_STATUS_FOR_STEP[step.type];
    try {
      const write = writeBatch(db);
      const now = new Date().toISOString();
      // Washed or dried again after a vendor: its services say whether it needs ironing
      const again = step.type === 'wash' || step.type === 'dry' || step.type === 'hang-dry' ? { backFromVendor: null } : {};
      step.batches.forEach((entry) => write.update(doc(db, 'batches', entry.batchId), { status, queue: null, ...again, ...updatedFields(now) }));
      await write.commit();
    } catch (error) {
      throw friendlyError("move the batches' status", error);
    }
    for (const workOrderId of new Set(step.batches.map((entry) => entry.workOrderId))) {
      await batchService.syncWorkOrder(workOrderId);
    }
  },

  async update(id: string, changes: RecordChanges<ProcessStep>): Promise<ProcessStep> {
    const current = await base.getOne(id);
    const next = { ...current, ...changes };
    validate(next);
    const ids = changes.batches || changes.products ? idsFor(next) : {};
    const saved = await base.update(id, { ...changes, ...ids });
    // A wash or dry just finished (Finish, or an end time added when editing): its batches are Washed / Dried
    if (saved.endedAt && !current.endedAt) await processStepService.markDone(saved);
    return saved;
  },

  // Marks a running step as done (now, unless another time is given)
  async finish(id: string, endedAt = new Date().toISOString()): Promise<ProcessStep> {
    return processStepService.update(id, { endedAt });
  },

  // Steps started after a moment (ISO), for the stock: what washing used (James, 2026-12-13). One range on one field,
  // so no extra index is needed.
  async getSince(startedAfter: string): Promise<ProcessStep[]> {
    try {
      const snapshot = await getDocs(query(collection(db, 'process-steps'), where('startedAt', '>', startedAfter)));
      return snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep);
    } catch (error) {
      throw friendlyError('load what washing used', error);
    }
  },

  // Steps still running (not finished), newest first
  runningQuery: () => query(collection(db, 'process-steps'), where('endedAt', '==', null)),

  async getRunning(): Promise<ProcessStep[]> {
    try {
      const snapshot = await getDocs(processStepService.runningQuery());
      return sortSteps(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep));
    } catch (error) {
      throw friendlyError('load the running machines', error);
    }
  },

  // Every step that used a wash recipe (for "the machine program used last time")
  async getForRecipe(washProgramId: string): Promise<ProcessStep[]> {
    try {
      const snapshot = await getDocs(query(collection(db, 'process-steps'), where('washProgramId', '==', washProgramId)));
      return sortSteps(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep));
    } catch (error) {
      throw friendlyError('load the wash recipe’s history', error);
    }
  },

  // Steps that include any of these batches (up to 30, a Firestore limit), e.g. to count loads already dried
  async getForBatches(batchIds: string[]): Promise<ProcessStep[]> {
    if (batchIds.length === 0) return [];
    try {
      const snapshot = await getDocs(query(collection(db, 'process-steps'), where('batchIds', 'array-contains-any', batchIds.slice(0, 30))));
      return sortSteps(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep));
    } catch (error) {
      throw friendlyError("load the batches' history", error);
    }
  },

  // A batch's full history: running steps first, then newest first
  async getForBatch(batchId: string): Promise<ProcessStep[]> {
    try {
      const snapshot = await getDocs(query(collection(db, 'process-steps'), where('batchIds', 'array-contains', batchId)));
      return sortSteps(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep));
    } catch (error) {
      throw friendlyError("load the batch's history", error);
    }
  },
};
