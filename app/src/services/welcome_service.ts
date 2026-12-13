import { collection, getCountFromServer, getDocs, query, where } from 'firebase/firestore';
import type { QueryConstraint } from 'firebase/firestore';
import { db } from './firebase/config';
import type { WorkOrder } from '../types/work_order_interface';
import type { Outsourcing } from '../types/outsourcing_interface';
import type { Equipment } from '../types/equipment_interface';
import type { Machine } from '../types/machine_interface';

// What the Laundry app's welcome line counts (James, 2026-12-06). Kept cheap: counts on one field, or on equal values
// only (Firestore serves those without extra indexes), and small lists (open work orders, outsourcing out with vendors,
// machines out of service). Each part is on its own: one that fails is left out (null) and its message isn't shown.
export interface LaundryCounts {
  overdueOrders: number | null; // Due before today, not ready yet
  dueTodayOrders: number | null; // Due today, not ready yet
  dropOffsToday: number | null; // Scheduled, arriving today, the client brings it
  waitingInspection: number | null; // Received, not started
  collectionsToday: number | null; // Planned collection trips today
  deliveriesToday: number | null; // Planned delivery trips today
  batchesTreatment: number | null;
  batchesMachines: number | null; // Washing or drying
  batchesIroning: number | null;
  batchesPacking: number | null;
  outsourcingDueToday: number | null; // Sent, expected back today
  outsourcingOverdue: number | null; // Sent, expected back before today
  outsourcingToSend: number | null;
  machinesOut: string[] | null; // Names of the machines out of service
}

const count = async (name: string, ...filters: QueryConstraint[]) =>
  (await getCountFromServer(query(collection(db, name), ...filters))).data().count;

// Runs a part, or gives null (and a note in the console) when it fails
async function part<T>(label: string, run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    console.warn(`Welcome line: couldn't count ${label}`, error);
    return null;
  }
}

async function getLaundryCounts(today: string): Promise<LaundryCounts> {
  const [orders, sent, machines, ...counts] = await Promise.all([
    // Work orders not ready yet (usually a few dozen): overdue, due today, arriving today and waiting are worked out here
    part('work orders', async () =>
      (await getDocs(query(collection(db, 'work-orders'), where('status', 'in', ['scheduled', 'received', 'processing'])))).docs.map(
        (snap) => snap.data() as WorkOrder,
      ),
    ),
    part('outsourcing', async () => (await getDocs(query(collection(db, 'outsourcing'), where('status', '==', 'sent')))).docs.map((snap) => snap.data() as Outsourcing)),
    // Out-of-service washers and dryers (status is the machine's; the type is its equipment's, James 2026-12-12)
    part('machines', async () => {
      const machines = (await getDocs(query(collection(db, 'machines'), where('status', '==', 'out-of-service')))).docs.map((snap) => snap.data() as Machine);
      if (!machines.length) return [];
      const equipment = new Map((await getDocs(collection(db, 'equipment'))).docs.map((snap) => [snap.id, snap.data() as Equipment]));
      return machines.filter((machine) => ['washer', 'dryer'].includes(equipment.get(machine.equipmentId)?.type ?? '')).map((machine) => machine.name);
    }),
    part('collections', () => count('logistics', where('kind', '==', 'collection'), where('status', '==', 'planned'), where('date', '==', today))),
    part('deliveries', () => count('logistics', where('kind', '==', 'delivery'), where('status', '==', 'planned'), where('date', '==', today))),
    part('treatment', () => count('batches', where('status', '==', 'treatment'))),
    part('machines batches', () => count('batches', where('status', 'in', ['washing', 'drying']))),
    part('ironing', () => count('batches', where('status', '==', 'ironing'))),
    part('packing', () => count('batches', where('status', '==', 'packing'))),
    part('to send', () => count('outsourcing', where('status', '==', 'to-send'))),
  ]);
  const [collectionsToday, deliveriesToday, batchesTreatment, batchesMachines, batchesIroning, batchesPacking, outsourcingToSend] = counts;
  const ordersWhere = (test: (order: WorkOrder) => boolean) => (orders ? orders.filter(test).length : null);
  const sentWhere = (test: (record: Outsourcing) => boolean) => (sent ? sent.filter(test).length : null);
  return {
    overdueOrders: ordersWhere((order) => Boolean(order.dueDate) && order.dueDate < today),
    dueTodayOrders: ordersWhere((order) => order.dueDate === today),
    dropOffsToday: ordersWhere(
      (order) => order.status === 'scheduled' && order.arrivalDate === today && (order.logistics === 'none' || order.logistics === 'delivery'),
    ),
    waitingInspection: ordersWhere((order) => order.status === 'received'),
    collectionsToday,
    deliveriesToday,
    batchesTreatment,
    batchesMachines,
    batchesIroning,
    batchesPacking,
    outsourcingDueToday: sentWhere((record) => record.expectedBackDate === today),
    outsourcingOverdue: sentWhere((record) => Boolean(record.expectedBackDate) && (record.expectedBackDate as string) < today),
    outsourcingToSend,
    machinesOut: machines,
  };
}

export const welcomeService = { getLaundryCounts };
