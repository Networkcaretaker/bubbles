import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PackageOpen, Plus } from 'lucide-react';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { dueState, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import { JobIcon } from '../../client-jobs/Card';
import { DueBadge } from '../../work-orders/DueBadge';

// Laundry app → Booking In, step 1 (Feature Phase 9, James 2026-12-04): the Scheduled work orders (booked, nothing
// here yet), oldest booking first. Tapping one books it in (steps 2 and 3, Wizard.tsx).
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

  const scheduled = (orders.data ?? [])
    .filter((order) => order.status === 'scheduled')
    .sort((a, b) => (a.timestamp?.createdAt ?? '').localeCompare(b.timestamp?.createdAt ?? ''));
  const shown = scheduled.filter((order) =>
    matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name),
  );

  return (
    <AppPage
      title="Booking In"
      icon={PackageOpen}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose the work order that has arrived</p>}
      back={base}
      buttons={<TouchButton icon={Plus} to={`${base}/booking-in/new`}>New Order</TouchButton>}
    >
      {scheduled.length > 0 && (
        <Input type="search" placeholder="Search client, job or WO number…" value={search} onChange={(e) => setSearch(e.target.value)} className="py-3 text-base" />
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
          {shown.map((order) => (
            <Tile
              key={order.id}
              to={`${base}/booking-in/${order.id}`}
              overline={clientNames.get(order.clientId)}
              title={workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}
              subtitle={workOrderNumber(order)}
              avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
              badge={<DueBadge state={dueState(order)} />}
            />
          ))}
        </TileGrid>
      )}
    </AppPage>
  );
}
