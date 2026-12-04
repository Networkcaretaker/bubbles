import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarDays, PackageOpen, Plus, Truck } from 'lucide-react';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { tripHooks } from '../../../hooks/deliveryHooks';
import { formatShortDay } from '../../../functions/shared_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import { dueState, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import { JobIcon } from '../../client-jobs/Card';
import { DueBadge } from '../../work-orders/DueBadge';

// Laundry app → Booking In, step 1 (Feature Phase 9, James 2026-12-04): the Scheduled work orders (booked, nothing
// here yet), by the day each is due to arrive (soonest first; no day set last, oldest booking first). Each tile
// shows that day: a pickup's from its planned collection trip, a scheduled drop-off's from the work order
// (arrivalDate) (James 2026-12-04). Tapping one books it in (steps 2 and 3, Wizard.tsx).
// New Order: choose the client, the job, new or clone, then the new order wizard (New*.tsx).
export default function BookingInList() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const orders = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);
  const { data: collections = [] } = tripHooks.usePlannedCollections();
  const pickupDay = useMemo(() => new Map(collections.filter((trip) => trip.date).map((trip) => [trip.workOrderId, trip.date as string])), [collections]);

  // The day it's due here, and how: picked up (collection trip) or dropped off by the client
  const arrival = (order: WorkOrder): { day: string; pickup: boolean } | null => {
    const pickup = order.logistics === 'collection' || order.logistics === 'both';
    const day = pickup ? pickupDay.get(order.id) : order.arrivalDate;
    return day ? { day, pickup } : null;
  };

  const scheduled = (orders.data ?? [])
    .filter((order) => order.status === 'scheduled')
    .sort(
      (a, b) =>
        (arrival(a)?.day ?? '9999').localeCompare(arrival(b)?.day ?? '9999') || (a.timestamp?.createdAt ?? '').localeCompare(b.timestamp?.createdAt ?? ''),
    );
  const shown = scheduled.filter((order) =>
    matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name),
  );

  return (
    <AppPage
      title="Booking In"
      icon={PackageOpen}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose the work order that has arrived</p>}
      back={base}
      buttons={
        <TouchButton icon={Plus} to={`${base}/booking-in/new`}>
          New Order
        </TouchButton>
      }
    >
      {scheduled.length > 0 && (
        <Input
          type="search"
          placeholder="Search client, job or WO number…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="py-3 text-base"
        />
      )}
      {orders.isLoading ? (
        <LoadingState />
      ) : orders.error ? (
        <ErrorState message={orders.error.message} onRetry={() => orders.refetch()} />
      ) : !shown.length ? (
        <EmptyState
          icon={PackageOpen}
          title={search ? 'No scheduled work orders match your search' : 'Nothing to book in'}
          message={search ? undefined : 'Scheduled work orders show here until they’re booked in.'}
        />
      ) : (
        <TileGrid>
          {shown.map((order) => {
            const due = arrival(order);
            return (
              <Tile
                key={order.id}
                to={`${base}/booking-in/${order.id}`}
                overline={clientNames.get(order.clientId)}
                title={workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}
                subtitle={workOrderNumber(order)}
                avatar={
                  <JobIcon
                    job={{
                      jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential',
                    }}
                  />
                }
                badge={<DueBadge state={dueState(order)} />}
                note={
                  due && (
                    <span className="inline-flex items-center gap-1">
                      {due.pickup ? <Truck className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
                      {due.pickup ? 'Pickup' : 'Drop-off'} {formatShortDay(due.day)}
                    </span>
                  )
                }
              />
            );
          })}
        </TileGrid>
      )}
    </AppPage>
  );
}
