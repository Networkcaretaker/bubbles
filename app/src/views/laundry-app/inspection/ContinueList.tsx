import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { AppPage, TileGrid } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Input } from '../../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import type { WorkOrder } from '../../../types/work_order_interface';
import { JobIcon } from '../../client-jobs/Card';
import { DueCountdown } from './Parts';

// Laundry app → Inspection → Continue an order, step 2 (Feature Phase 9, James 2026-12-04): Processing work orders
// in two groups, each soonest due first: still being sorted (batches at Sorting: worked out from the batches, no flag
// on the work order), then already sorted but still Processing (James, 2026-12-04: to check or correct their counts).
export default function InspectionContinueList() {
  const { staffId } = useParams<{ staffId: string }>();
  const inspection = `/laundry-app/${staffId}/inspection`;
  const orders = workOrderHooks.useActive();
  const sorting = batchHooks.useSorting();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);
  const toSort = useMemo(() => {
    const counts = new Map<string, number>();
    for (const batch of sorting.data ?? []) counts.set(batch.workOrderId, (counts.get(batch.workOrderId) ?? 0) + 1);
    return counts;
  }, [sorting.data]);

  const started = (orders.data ?? []).filter((order) => order.status === 'processing').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const shown = started.filter((order) =>
    matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name),
  );
  const stillSorting = shown.filter((order) => toSort.has(order.id));
  const sorted = shown.filter((order) => !toSort.has(order.id));

  const tiles = (list: WorkOrder[]) => (
    <TileGrid>
      {list.map((order) => {
        const count = toSort.get(order.id) ?? 0;
        return (
          <Tile
            key={order.id}
            to={`${inspection}/continue/${order.id}`}
            overline={clientNames.get(order.clientId)}
            title={workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}
            subtitle={`${workOrderNumber(order)} · ${count ? `${count} to sort` : 'all sorted'}`}
            avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
            badge={<DueCountdown order={order} />}
          />
        );
      })}
    </TileGrid>
  );
  const loadError = orders.error ?? sorting.error;

  return (
    <AppPage title="Inspection" icon={RotateCcw} subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 2 · Choose the order to continue</p>} back={inspection}>
      {started.length > 0 && (
        <Input type="search" placeholder="Search client, job or WO number…" value={search} onChange={(e) => setSearch(e.target.value)} className="py-3 text-base" />
      )}
      {orders.isLoading || sorting.isLoading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorState message={loadError.message} onRetry={() => { orders.refetch(); sorting.refetch(); }} />
      ) : !shown.length ? (
        <EmptyState
          icon={RotateCcw}
          title={search ? 'No orders match your search' : 'Nothing to continue'}
          message={search ? undefined : 'Processing orders show here: still being sorted first, then sorted.'}
        />
      ) : (
        <>
          {stillSorting.length > 0 && (
            <>
              <p className="text-lg font-medium text-white">Still being sorted</p>
              {tiles(stillSorting)}
            </>
          )}
          {sorted.length > 0 && (
            <>
              <p className="text-lg font-medium text-white">Sorted, still processing</p>
              {tiles(sorted)}
            </>
          )}
        </>
      )}
    </AppPage>
  );
}
