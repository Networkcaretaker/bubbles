import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage, TileGrid } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { byDueDate, isHandedOver, WORK_ORDER_STATUS_OPTIONS, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import { JobIcon } from '../../client-jobs/Card';
import { DueCountdown } from '../inspection/Parts';
import { GroupTitle, SearchBox } from '../records/Parts';

// Ready first (James, 2026-12-14), then the others in their usual order
const ACTIVE = WORK_ORDER_STATUS_OPTIONS.filter((option) => !isHandedOver(option.value)).sort((a, b) => Number(b.value === 'ready') - Number(a.value === 'ready'));

// /laundry-app/{staffId}/labels (James, 2026-12-14): print any label again. First the work order: every active one, in
// groups by status (Ready at the top), soonest due first. Choosing one opens its labels (Order.tsx).
export default function AppLabels() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const { data: orders = [], isLoading, error, refetch } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const shown = orders
    .filter((order) => !isHandedOver(order.status))
    .map((order) => ({ order, name: workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId)) }))
    .filter(({ order, name }) => matchesSearch(search, workOrderNumber(order), order.reference, name, clientNames.get(order.clientId)));

  return (
    <AppPage title="Labels" icon={Tag} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose the work order to print labels for</p>}>
      <SearchBox value={search} onChange={setSearch} placeholder="Search client, job or WO number…" />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Tag} title={search ? 'No work orders match your search' : 'No active work orders'} />
      ) : (
        ACTIVE.map(({ value, label }) => {
          const group = shown.filter(({ order }) => order.status === value).sort((a, b) => byDueDate(a.order, b.order));
          if (!group.length) return null;
          return (
            <div key={value} className="space-y-3">
              <GroupTitle title={label} count={group.length} />
              <TileGrid>
                {group.map(({ order, name }) => (
                  <WorkOnly key={order.id}>
                    <Tile
                      to={`${base}/labels/${order.id}`}
                      overline={clientNames.get(order.clientId)}
                      title={name}
                      subtitle={[workOrderNumber(order), order.reference].filter(Boolean).join(' · ')}
                      avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
                      badge={<DueCountdown order={order} />}
                    />
                  </WorkOnly>
                ))}
              </TileGrid>
            </div>
          );
        })
      )}
    </AppPage>
  );
}
