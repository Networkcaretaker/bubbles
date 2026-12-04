import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PlayCircle } from 'lucide-react';
import { AppPage, TileGrid } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import { JobIcon } from '../../client-jobs/Card';
import { DueCountdown } from './Parts';

// Laundry app → Inspection → Start a new order, step 2 (Feature Phase 9, James 2026-12-04): the Received work orders
// (here, nothing sorted yet), soonest due first. Tapping one starts its inspection (steps 3–4, Batches.tsx).
export default function InspectionNewList() {
  const { staffId } = useParams<{ staffId: string }>();
  const inspection = `/laundry-app/${staffId}/inspection`;
  const orders = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const received = (orders.data ?? []).filter((order) => order.status === 'received').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const shown = received.filter((order) =>
    matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name),
  );

  return (
    <AppPage title="Inspection" icon={PlayCircle} subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 2 · Choose the order to start</p>} back={inspection}>
      {received.length > 0 && (
        <Input type="search" placeholder="Search client, job or WO number…" value={search} onChange={(e) => setSearch(e.target.value)} className="py-3 text-base" />
      )}
      {orders.isLoading ? (
        <LoadingState />
      ) : orders.error ? (
        <ErrorState message={orders.error.message} onRetry={() => orders.refetch()} />
      ) : !shown.length ? (
        <EmptyState
          icon={PlayCircle}
          title={search ? 'No received work orders match your search' : 'Nothing to start'}
          message={search ? undefined : 'Work orders show here once they’re received (Booking In).'}
        />
      ) : (
        <TileGrid>
          {shown.map((order) => (
            <Tile
              key={order.id}
              to={`${inspection}/new/${order.id}`}
              overline={clientNames.get(order.clientId)}
              title={workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}
              subtitle={workOrderNumber(order)}
              avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
              badge={<DueCountdown order={order} />}
            />
          ))}
        </TileGrid>
      )}
    </AppPage>
  );
}
