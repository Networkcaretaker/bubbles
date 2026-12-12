import type { Logistics, WorkOrder, WorkOrderStatus } from '../types/work_order_interface';
import type { ClientJob } from '../types/client_job_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Status ----------

export const WORK_ORDER_STATUS_OPTIONS: Option<WorkOrderStatus>[] = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'received', label: 'Received' },
  { value: 'processing', label: 'Processing' },
  { value: 'ready', label: 'Ready' },
  { value: 'out-for-delivery', label: 'Out for delivery' },
  { value: 'collected', label: 'Collected' },
  { value: 'delivered', label: 'Delivered' },
];

export const WORK_ORDER_STATUS_TONES: Record<WorkOrderStatus, BadgeTone> = {
  scheduled: 'muted',
  received: 'brand',
  processing: 'purple',
  ready: 'accent',
  'out-for-delivery': 'warning',
  collected: 'success',
  delivered: 'success',
};

export const workOrderStatusLabel = (status?: WorkOrderStatus) => labelFrom(WORK_ORDER_STATUS_OPTIONS, status);

// Collected or delivered: the laundry has been handed back
export const isHandedOver = (status: WorkOrderStatus) => status === 'collected' || status === 'delivered';

// Active = not handed back yet (scheduled pickups count as active)
export const isActiveWorkOrder = (order: Pick<WorkOrder, 'status'>) => !isHandedOver(order.status);

// The active statuses, for loading only the active work orders (the Clients table counts)
export const ACTIVE_WORK_ORDER_STATUSES: WorkOrderStatus[] = WORK_ORDER_STATUS_OPTIONS.map((option) => option.value).filter((status) => !isHandedOver(status));

// Status filter for lists: Active, Handed back, or one status ('' = all)
export const STATUS_FILTER_OPTIONS: Option<string>[] = [
  { value: 'active', label: 'Active (not handed back)' },
  { value: 'handed-over', label: 'Handed back' },
  ...WORK_ORDER_STATUS_OPTIONS,
];

export function matchesStatusFilter(order: Pick<WorkOrder, 'status'>, filter: string): boolean {
  if (!filter) return true;
  if (filter === 'active') return isActiveWorkOrder(order);
  if (filter === 'handed-over') return isHandedOver(order.status);
  return order.status === filter;
}

// The statuses this order goes through, in order. Pickups start Scheduled; deliveries go out and are Delivered;
// everything else is Collected at the counter.
export function statusSteps(logistics: Logistics): WorkOrderStatus[] {
  const comesBy = logistics === 'collection' || logistics === 'both';
  const goesBy = logistics === 'delivery' || logistics === 'both';
  return [
    ...(comesBy ? (['scheduled'] as const) : []),
    'received',
    'processing',
    'ready',
    ...(goesBy ? (['out-for-delivery', 'delivered'] as const) : (['collected'] as const)),
  ];
}

// The next status in this order's own steps, or undefined at the end (or when the status isn't one of its steps)
export function nextStatus(order: Pick<WorkOrder, 'status' | 'logistics'>): WorkOrderStatus | undefined {
  const steps = statusSteps(order.logistics);
  const index = steps.indexOf(order.status);
  return index === -1 ? undefined : steps[index + 1];
}

// Moving to a status also records when, unless that date is already set
export function datesForStatus(order: Pick<WorkOrder, 'dateReceived' | 'dateReady' | 'dateHandedOver'>, status: WorkOrderStatus, now = new Date()) {
  const at = now.toISOString();
  const changes: Partial<Pick<WorkOrder, 'dateReceived' | 'dateReady' | 'dateHandedOver'>> = {};
  if (status === 'received' && !order.dateReceived) changes.dateReceived = at;
  if (status === 'ready' && !order.dateReady) changes.dateReady = at;
  if (isHandedOver(status) && !order.dateHandedOver) changes.dateHandedOver = at;
  return changes;
}

// ---------- Logistics ----------

export const LOGISTICS_OPTIONS: (Option<Logistics> & { description: string })[] = [
  { value: 'none', label: 'None', description: 'Dropped off and collected by the client' },
  { value: 'collection', label: 'Collection', description: 'We collect it; the client collects it back' },
  { value: 'delivery', label: 'Delivery', description: 'Dropped off; we deliver it back' },
  { value: 'both', label: 'Collection and delivery', description: 'We collect it and deliver it back' },
];

export const logisticsLabel = (logistics?: Logistics) => labelFrom(LOGISTICS_OPTIONS, logistics);

// Orders that can be cloned (Laundry app → New Order → Clone): finished ones, so their batches and counts are final
// (James, 2026-12-04): Ready, Out for delivery, Collected and Delivered.
export const CLONEABLE_STATUSES: WorkOrderStatus[] = ['ready', 'out-for-delivery', 'collected', 'delivered'];
export const isCloneable = (order: Pick<WorkOrder, 'status'>) => CLONEABLE_STATUSES.includes(order.status);

// The New Work Order form asks two simple questions; together they give the logistics.
// drop-off = dropped off now (Received straight away); scheduled-drop-off = the client will bring it (Scheduled, no
// trip; Laundry app, James 2026-12-04); pickup = we collect it (Scheduled, with a collection trip).
export type Arrival = 'drop-off' | 'scheduled-drop-off' | 'pickup';
export type Return = 'collect' | 'deliver';

export function logisticsFrom(arrival: Arrival, handBack: Return): Logistics {
  if (arrival === 'pickup') return handBack === 'deliver' ? 'both' : 'collection';
  return handBack === 'deliver' ? 'delivery' : 'none';
}

// ---------- Due date (a day, "2026-11-20") ----------

// "2026-11-16" for a date in local time
export function toDayString(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// "2026-11-20" → a local Date at midnight (new Date("2026-11-20") would be midnight UTC)
export function fromDayString(day: string): Date {
  const [yyyy, mm, dd] = day.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

export function addDays(day: string, days: number): string {
  const date = fromDayString(day);
  date.setDate(date.getDate() + days);
  return toDayString(date);
}

export const DEFAULT_TURNAROUND_DAYS = 4;

// Today plus the Client Job's usual turnaround (4 days if it has none)
export const dueDateFor = (job?: Pick<ClientJob, 'turnaroundDays'>, today = new Date()) =>
  addDays(toDayString(today), job?.turnaroundDays ?? DEFAULT_TURNAROUND_DAYS);

// "Fri 20 Nov 2026"
export const formatDueDate = (day?: string) =>
  day ? fromDayString(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';

// Sort by due day, soonest first. An order saved without one (older records) goes last instead of breaking the list
export const byDueDate = (a: Pick<WorkOrder, 'dueDate'>, b: Pick<WorkOrder, 'dueDate'>) =>
  (a.dueDate || '9999').localeCompare(b.dueDate || '9999');

export type DueState = 'overdue' | 'today' | 'tomorrow' | 'later';

// Whole days from today to the due day: 0 = today, 1 = tomorrow, -2 = two days late
export function daysUntilDue(dueDate: string, today = new Date()): number {
  return Math.round((fromDayString(dueDate).getTime() - fromDayString(toDayString(today)).getTime()) / 86_400_000);
}

// How close an active order's due date is. Orders already handed back have no due state.
export function dueState(order: Pick<WorkOrder, 'status' | 'dueDate'>, today = new Date()): DueState | null {
  if (!order.dueDate || !isActiveWorkOrder(order)) return null;
  const todayDay = toDayString(today);
  if (order.dueDate < todayDay) return 'overdue';
  if (order.dueDate === todayDay) return 'today';
  if (order.dueDate === addDays(todayDay, 1)) return 'tomorrow';
  return 'later';
}

// ---------- Names, references and bag labels ----------

// What to call the order: the Client Job's name, or the client's name for a walk-in's "General" job
export const workOrderName = (job?: Pick<ClientJob, 'name' | 'jobType'>, clientName?: string) =>
  job?.jobType === 'general' && clientName ? clientName : (job?.name ?? 'Unknown client job');

// "MY Serenity" on 12 Nov 2026 → "my-serenity-261112"
export function workOrderReference(name: string, date = new Date()): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // é → e
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}-${toDayString(date).slice(2).replace(/-/g, '')}`;
}

// "Villa Sol", 3 → ["Villa Sol 1/3", "Villa Sol 2/3", "Villa Sol 3/3"]
export const bagLabels = (name: string, count?: number | null) =>
  Array.from({ length: count ?? 0 }, (_, index) => `${name} ${index + 1}/${count}`);

// For choosing a previous order to copy: "WO-0012 · received 9 Nov 2026"
export function previousOrderLabel(order: Pick<WorkOrder, 'number' | 'dateReceived' | 'timestamp'>): string {
  const when = order.dateReceived ?? order.timestamp?.createdAt;
  const day = when ? new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return `${workOrderNumber(order)}${day ? ` · ${order.dateReceived ? 'received' : 'booked'} ${day}` : ''}`;
}

// ISO date-time ⇄ the value a <input type="datetime-local"> uses (local time, no seconds)
export function toDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export const fromDateTimeInput = (value: string): string | null => (value ? new Date(value).toISOString() : null);

// "WO-0042" (older orders made before numbering show "WO-—")
export const workOrderNumber = (order: { number?: number }) =>
  order.number ? `WO-${String(order.number).padStart(4, '0')}` : 'WO-—';
