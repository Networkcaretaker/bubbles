// Auto Run on washers and dryers (James, 2026-12-08). Every minute, for each washer with Auto Run on:
//   - a wash running in it that has reached its expected end is finished (at that time), its batches → Washed
//   - when nothing is running, a minute after the last finish, the batch at the top of its wash queue is started,
//     with the cycle, recipe and products saved when it was queued, and whoever turned Auto Run on as the operator
// Dryers the same (James, 2026-12-08): their dry queue, dry steps (no recipe or products), and a finished dry moves its
// batches from Drying to Dried, unless another dry of theirs is still running.
// It stops itself (with why, shown in the Laundry app) when the queue is empty, a wash has no expected end (no cycle
// time: someone finishes it by hand), or the machine is out of service.
// Machines (James, 2026-12-12): Auto Run and status are on the machine ('machines'); its type and programs are its
// equipment's ('equipment', machine.equipmentId). Steps use machineIds, queued batches queue.machineId.
// Keep in step with: app/src/types/machine_interface.ts (autoRun), app/src/services/process_step_service.ts
// (start, markWashed, moveBatches), app/src/functions/batch_functions.ts (machineQueue, workOrderStatusFromBatches).

import { getFirestore } from 'firebase-admin/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import { onSchedule } from 'firebase-functions/scheduler';
import { logger } from 'firebase-functions';

const WAIT_MS = 60_000; // Between one wash finishing and the next starting

interface Stamp {
  uid: string;
  name: string;
}

interface Machine {
  id: string;
  name: string;
  equipmentId: string;
  status: string;
  autoRun?: { by: Stamp; since: string; lastEndedAt?: string | null } | null;
  // From its equipment
  type: string;
  programs?: { name: string; minutes: number | null }[];
}

interface Step {
  id: string;
  type: string;
  machineIds: string[];
  batches: { batchId: string; workOrderId: string; tag: string }[];
  expectedEndAt?: string | null;
}

interface QueuedBatch {
  id: string;
  loads?: number | null;
  name?: string;
  status: string;
  tag?: string;
  workOrderId: string;
  queue?: {
    machineId: string;
    machineProgram: string;
    washProgramId: string | null;
    products: { productId: string }[];
    loads?: number;
    queuedAt: string;
    position?: number;
  } | null;
}

const updated = (at: string, by: Stamp) => ({ 'timestamp.updatedAt': at, updatedBy: by });
// What each kind of machine does: its queue status, step type, and the status while running / when done
const KINDS = {
  washer: { queue: 'wash-queue', step: 'wash', doing: 'washing', done: 'washed' },
  dryer: { queue: 'dry-queue', step: 'dry', doing: 'drying', done: 'dried' }, // Or Ready to iron: see driedStatus
} as const;
type Kind = (typeof KINDS)[keyof typeof KINDS];
const kindOf = (machine: Machine): Kind | null => (machine.type === 'washer' || machine.type === 'dryer' ? KINDS[machine.type] : null);

const position = (batch: QueuedBatch) => batch.queue?.position ?? (batch.queue ? Date.parse(batch.queue.queuedAt) : Infinity);

async function stop(db: Firestore, machine: Machine, reason: string) {
  const at = new Date().toISOString();
  await db.doc(`machines/${machine.id}`).update({ autoRun: null, autoRunStop: { at, reason }, 'timestamp.updatedAt': at });
  logger.info(`Auto Run stopped on ${machine.name}: ${reason}`);
}

// Ready to iron when the batch needs ironing (an in-house Ironing & Pressing service on an item or the batch), else
// Dried (James, 2026-12-09). Keep in step with needsIroning / driedStatus in app/src/functions/batch_functions.ts
interface ServiceInfo {
  category?: string;
  provider?: string;
}
function driedStatus(batch: FirebaseFirestore.DocumentData, services: Map<string, ServiceInfo>): string {
  const lines = (batch.itemLines ?? []) as { quantity: number; serviceIds?: string[]; loadServiceIds?: string[] }[];
  const ids = [
    ...lines.filter((line) => line.quantity > 0).flatMap((line) => [...(line.serviceIds ?? []), ...(line.loadServiceIds ?? [])]),
    ...((batch.services ?? []) as { serviceId: string }[]).map((entry) => entry.serviceId),
  ];
  const ironing = ids.some((id) => {
    const service = services.get(id);
    return service?.category === 'ironing-and-pressing' && service.provider !== 'outsourced';
  });
  return ironing ? 'ready-to-iron' : 'dried';
}

// A wash (dry) has ended: the step gets its end time, its batches still at Washing (Drying) move to Washed (Dried).
// A batch still in another running dry (it dries in several loads) stays at Drying.
async function finish(db: Firestore, machine: Machine, step: Step, by: Stamp, running: Step[]) {
  const endedAt = step.expectedEndAt as string;
  const now = new Date().toISOString();
  const write = db.batch();
  write.update(db.doc(`process-steps/${step.id}`), { endedAt, ...updated(now, by) });
  const drying = step.type === 'dry' || step.type === 'hang-dry';
  if (step.type === 'wash' || drying) {
    const [from, to] = drying ? ['drying', 'dried'] : ['washing', 'washed'];
    const services = drying
      ? new Map((await db.collection('services').get()).docs.map((snap) => [snap.id, snap.data() as ServiceInfo]))
      : new Map<string, ServiceInfo>();
    const stillDrying = new Set(
      running.filter((other) => other.id !== step.id && (other.type === 'dry' || other.type === 'hang-dry')).flatMap((other) => other.batches.map((entry) => entry.batchId)),
    );
    for (const entry of step.batches) {
      if (drying && stillDrying.has(entry.batchId)) continue;
      const snap = await db.doc(`batches/${entry.batchId}`).get();
      const status = snap.get('status');
      if (snap.exists && (status === from || (drying && status === 'hang-drying'))) {
        write.update(snap.ref, { status: drying ? driedStatus(snap.data() ?? {}, services) : to, ...updated(now, by) });
      }
    }
  }
  write.update(db.doc(`machines/${machine.id}`), { 'autoRun.lastEndedAt': endedAt });
  await write.commit();
  logger.info(`Auto Run finished the ${step.type} on ${machine.name}`);
}

// Starts the batch at the top of the machine's queue, unless something changed since it was read
async function startNext(db: Firestore, machine: Machine, kind: Kind, next: QueuedBatch, by: Stamp): Promise<'started' | 'skipped'> {
  const stepRef = db.collection('process-steps').doc();
  const minutes = machine.programs?.find((program) => program.name === next.queue?.machineProgram)?.minutes ?? null;
  const result = await db.runTransaction(async (transaction) => {
    const [batchSnap, machineSnap] = await Promise.all([transaction.get(db.doc(`batches/${next.id}`)), transaction.get(db.doc(`machines/${machine.id}`))]);
    const batch = batchSnap.data() as QueuedBatch | undefined;
    if (!batch || batch.status !== kind.queue || batch.queue?.machineId !== machine.id || !machineSnap.get('autoRun')) return 'skipped' as const;
    const queue = batch.queue;
    const now = new Date();
    const startedAt = now.toISOString();
    const expectedEndAt = minutes ? new Date(now.getTime() + minutes * 60_000).toISOString() : null;
    const wash = kind.step === 'wash';
    const products = wash ? (queue.products ?? []) : [];
    transaction.set(stepRef, {
      id: stepRef.id,
      type: kind.step,
      machineIds: [machine.id],
      machineProgram: queue.machineProgram ?? '',
      washProgramId: wash ? (queue.washProgramId ?? null) : null,
      products,
      batches: [{ batchId: next.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '', ...(wash ? {} : { loads: queue.loads ?? batch.loads ?? 1 }) }],
      batchIds: [next.id],
      productIds: [...new Set(products.map((entry) => entry.productId).filter(Boolean))],
      operator: by,
      startedAt,
      expectedEndAt,
      endedAt: null,
      note: 'Started by Auto Run',
      timestamp: { createdAt: startedAt, updatedAt: startedAt },
      createdBy: by,
      updatedBy: by,
    });
    transaction.update(batchSnap.ref, { status: kind.doing, queue: null, ...updated(startedAt, by) });
    return 'started' as const;
  });
  if (result === 'started') {
    // The work order follows: a Received (or Ready) order is now Processing
    const orderRef = db.doc(`work-orders/${next.workOrderId}`);
    const order = await orderRef.get();
    const status = order.get('status');
    if (order.exists && (status === 'received' || status === 'ready')) {
      await orderRef.update({ status: 'processing', ...updated(new Date().toISOString(), by) });
    }
    logger.info(`Auto Run started ${next.name ?? next.id} on ${machine.name}`);
    if (!minutes) await stop(db, machine, `${next.queue?.machineProgram || 'The cycle'} has no time set: finish it by hand`);
  }
  return result;
}

async function runMachine(db: Firestore, machine: Machine, running: Step[], queued: QueuedBatch[]) {
  const autoRun = machine.autoRun;
  if (!autoRun) return;
  const kind = kindOf(machine);
  if (!kind) return stop(db, machine, 'Not a washer or dryer');
  if (machine.status === 'out-of-service') return stop(db, machine, 'Machine out of service');

  const now = Date.now();
  const inIt = running.filter((step) => (step.machineIds ?? []).includes(machine.id));
  if (inIt.length) {
    if (inIt.some((step) => !step.expectedEndAt)) return stop(db, machine, `The ${kind.step} running has no end time: finish it by hand`);
    for (const step of inIt) {
      if (Date.parse(step.expectedEndAt as string) <= now) await finish(db, machine, step, autoRun.by, running);
    }
    return; // The next starts on a later run, a minute after
  }

  if (autoRun.lastEndedAt && now < Date.parse(autoRun.lastEndedAt) + WAIT_MS) return;
  const queue = queued.filter((batch) => batch.status === kind.queue && batch.queue?.machineId === machine.id).sort((a, b) => position(a) - position(b));
  if (!queue.length) return stop(db, machine, 'Queue empty');
  await startNext(db, machine, kind, queue[0], autoRun.by);
}

export const autoRunWashers = onSchedule({ schedule: 'every 1 minutes', maxInstances: 1, retryCount: 0, timeoutSeconds: 50 }, async () => {
  const db = getFirestore();
  const machinesSnap = await db.collection('machines').where('autoRun', '!=', null).get();
  if (machinesSnap.empty) return;
  const [runningSnap, queuedSnap, equipmentSnap] = await Promise.all([
    db.collection('process-steps').where('endedAt', '==', null).get(),
    db.collection('batches').where('status', 'in', ['wash-queue', 'dry-queue']).get(),
    db.collection('equipment').get(),
  ]);
  const equipment = new Map(equipmentSnap.docs.map((snap) => [snap.id, snap.data()]));
  const running = runningSnap.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as Step);
  const queued = queuedSnap.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as QueuedBatch);
  for (const snap of machinesSnap.docs) {
    const data = snap.data();
    const setup = equipment.get(data.equipmentId as string);
    const machine = { ...data, id: snap.id, type: (setup?.type as string) ?? 'other', programs: setup?.programs ?? [] } as Machine;
    try {
      await runMachine(db, machine, running, queued);
    } catch (error) {
      logger.error(`Auto Run on ${machine.name} failed`, error);
    }
  }
});
