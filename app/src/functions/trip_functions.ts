import type { Trip, TripKind, TripPayment, TripPaymentMethod, TripTiming } from '../types/trip_interface';
import type { DeliveryZone } from '../types/delivery_zone_interface';
import type { ClientJob } from '../types/client_job_interface';
import type { Logistics, WorkOrder, WorkOrderStatus } from '../types/work_order_interface';
import { formatEuro } from './catalog_functions';
import { isHandedOver } from './work_order_functions';
import type { SuggestedLine } from './charge_functions';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';
import { todayString } from './quote_functions';

// ---------- Trips (Phase 9b) ----------

export const TRIP_KIND_OPTIONS: Option<TripKind>[] = [
  { value: 'collection', label: 'Collection' },
  { value: 'delivery', label: 'Delivery' },
];

export const TRIP_TIMING_OPTIONS: (Option<TripTiming> & { description: string })[] = [
  { value: 'slot', label: 'Fixed slot', description: 'On a set day, maybe a time window' },
  { value: 'when-ready', label: 'When ready', description: 'As soon as the work order is ready' },
];

export const tripKindLabel = (kind?: TripKind) => labelFrom(TRIP_KIND_OPTIONS, kind);

// The trips a logistics choice needs: Collection → a collection, Delivery → a delivery, Both → one of each
export function tripKindsFor(logistics: Logistics): TripKind[] {
  return [
    ...(logistics === 'collection' || logistics === 'both' ? (['collection'] as const) : []),
    ...(logistics === 'delivery' || logistics === 'both' ? (['delivery'] as const) : []),
  ];
}

// A new trip for a work order: the Client Job's address and usual zone. A collection is booked for today (or the
// order's received date); a delivery is a slot on the due date (the agreed day), with no time window yet.
export function newTrip(
  kind: TripKind,
  order: Pick<WorkOrder, 'id' | 'clientId' | 'clientJobId' | 'dueDate' | 'arrivalDate'>,
  job: Pick<ClientJob, 'address' | 'deliveryZoneId'> | null,
  today = todayString(),
): Omit<Trip, 'id' | 'timestamp' | 'createdBy'> {
  return {
    workOrderId: order.id,
    clientId: order.clientId,
    clientJobId: order.clientJobId,
    kind,
    status: 'planned',
    timing: 'slot',
    date: kind === 'collection' ? order.arrivalDate || today : order.dueDate || null,
    timeFrom: null,
    timeTo: null,
    address: job?.address ?? {},
    instructions: '',
    zoneId: job?.deliveryZoneId ?? null,
    km: null,
    doneAt: null,
    doneBy: null,
    payment: null,
  };
}

// ---------- The Trips list (9c) ----------

export const TRIP_PAYMENT_METHOD_OPTIONS: Option<TripPaymentMethod>[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
];

// "Cash €45.00 · paid for both orders"
export const formatTripPayment = (payment: TripPayment) =>
  `${labelFrom(TRIP_PAYMENT_METHOD_OPTIONS, payment.method)} ${formatEuro(payment.amount)}${payment.note ? ` · ${payment.note}` : ''}`;

const READY_TO_GO: WorkOrderStatus[] = ['ready', 'out-for-delivery'];

// A delivery still to do whose work order isn't ready yet
export const notReadyForDelivery = (trip: Pick<Trip, 'kind' | 'status'>, order: Pick<WorkOrder, 'status'> | undefined) =>
  trip.kind === 'delivery' && trip.status === 'planned' && Boolean(order) && !READY_TO_GO.includes(order!.status) && !isHandedOver(order!.status);

export interface TripDay {
  overdue: Trip[]; // Planned on an earlier day and not done (shown when looking at today)
  day: Trip[]; // Booked for the day, done or not, by time
  readyToDeliver: Trip[]; // "When ready" deliveries whose work order is ready
  waiting: Trip[]; // "When ready" deliveries still being processed
  notBooked: Trip[]; // Planned with no day yet
}

// A day's trips for the list, in groups. Trips whose work order is gone are left out.
export function tripDay(trips: Trip[], orderById: Map<string, Pick<WorkOrder, 'status'>>, day: string, today = todayString()): TripDay {
  const known = trips.filter((trip) => orderById.has(trip.workOrderId));
  const planned = known.filter((trip) => trip.status === 'planned');
  const byTime = (a: Trip, b: Trip) => (a.timeFrom ?? a.timeTo ?? '99').localeCompare(b.timeFrom ?? b.timeTo ?? '99') || a.kind.localeCompare(b.kind);
  const whenReady = planned.filter((trip) => trip.timing === 'when-ready');
  const ready = (trip: Trip) => READY_TO_GO.includes(orderById.get(trip.workOrderId)!.status);
  return {
    overdue: day === today ? planned.filter((trip) => trip.timing === 'slot' && trip.date && trip.date < today).sort((a, b) => a.date!.localeCompare(b.date!) || byTime(a, b)) : [],
    day: known.filter((trip) => trip.timing === 'slot' && trip.date === day).sort(byTime),
    readyToDeliver: whenReady.filter(ready),
    waiting: whenReady.filter((trip) => !ready(trip) && !isHandedOver(orderById.get(trip.workOrderId)!.status)),
    notBooked: planned.filter((trip) => trip.timing === 'slot' && !trip.date),
  };
}

// "Tue 25 Nov, 10:00–12:00", "Tue 25 Nov", "When ready", "Not booked"
export function formatTripWhen(trip: Pick<Trip, 'timing' | 'date' | 'timeFrom' | 'timeTo'>): string {
  if (trip.timing === 'when-ready') return 'When ready';
  if (!trip.date) return 'Not booked';
  const day = new Date(`${trip.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = trip.timeFrom && trip.timeTo ? `${trip.timeFrom}–${trip.timeTo}` : trip.timeFrom ? `from ${trip.timeFrom}` : trip.timeTo ? `by ${trip.timeTo}` : '';
  return time ? `${day}, ${time}` : day;
}

// Trips in the order they happen: collections first, then by kind and date
export const sortTrips = (trips: Trip[]) =>
  [...trips].sort((a, b) => Number(a.kind === 'delivery') - Number(b.kind === 'delivery') || (a.date ?? '9').localeCompare(b.date ?? '9'));

// Each trip's charge line, at its zone's price (James, 2026-11-21: Both = two lines). A free zone gives a €0 line, so
// the invoice shows the free delivery; a per-km zone charges the trip's km. Key: trip | id | unit | price.
export function tripCharges(trips: Trip[], zoneById: Map<string, DeliveryZone>): SuggestedLine[] {
  return sortTrips(trips).map((trip) => {
    const zone = trip.zoneId ? zoneById.get(trip.zoneId) : undefined;
    const kind = tripKindLabel(trip.kind);
    const perKm = zone?.pricing === 'per-km';
    const unit = perKm ? 'per_km' : 'fixed';
    const unitPrice = !zone ? null : zone.pricing === 'free' ? 0 : zone.price;
    const quantity = perKm ? (trip.km && trip.km > 0 ? trip.km : null) : 1;
    const issue = !zone ? 'No delivery zone chosen' : unitPrice === null ? `${zone.name} has no price` : quantity === null ? 'Km not entered' : undefined;
    const line: SuggestedLine = {
      key: ['trip', trip.id, unit, unitPrice ?? '?'].join('|'),
      serviceId: null,
      itemId: null,
      size: null,
      description: zone ? `${kind} · ${zone.name}` : kind,
      unit,
      quantity,
      unitPrice,
      source: issue ? null : zone?.pricing === 'free' ? 'free' : 'zone',
      batchIds: [],
      issue,
    };
    return line;
  });
}
