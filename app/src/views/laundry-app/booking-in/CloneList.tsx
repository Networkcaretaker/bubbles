import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { AppPage, TileGrid } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { WORK_ORDER_STATUS_TONES, isCloneable, previousOrderLabel, workOrderStatusLabel } from '../../../functions/work_order_functions';
import { JobIcon } from '../../client-jobs/Card';
import { JobHeader } from './Parts';

// Booking In → New Order → Clone (Feature Phase 9, James 2026-12-04): the job's finished work orders (Ready, Out for
// delivery, Collected, Delivered), newest first.
// Choosing one opens the New Order wizard (?copy={id}); after the new order is created its batches are copied from
// that one (same batches, last time's counts as the expected items), as in the admin New Work Order form.
export default function CloneList() {
  const { staffId, clientId, jobId } = useParams<{ staffId: string; clientId: string; jobId: string }>();
  const base = `/laundry-app/${staffId}/booking-in/new/${clientId}/${jobId}`;
  const { data: client } = clientHooks.useOne(clientId);
  const { data: job } = clientJobHooks.useOne(jobId);
  const { data: orders, isLoading, error, refetch } = workOrderHooks.useForClientJob(jobId);
  const { data: batches } = batchHooks.useList();

  // Main batches per order (sub-batches are copied with their main batch)
  const batchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const batch of batches ?? []) if (!batch.parentBatchId) counts.set(batch.workOrderId, (counts.get(batch.workOrderId) ?? 0) + 1);
    return counts;
  }, [batches]);

  const shown = (orders ?? []).filter(isCloneable).sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));

  return (
    <AppPage title="Clone" icon={Copy} subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose the order to copy</p>} back={base}>
      {job && <JobHeader job={job} clientName={client?.name} />}
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Copy} title="No finished work orders for this job yet" message="Orders can be cloned once they’re Ready, Out for delivery, Collected or Delivered." />
      ) : (
        <TileGrid>
          {shown.map((order) => {
            const count = batchCounts.get(order.id);
            return (
              <Tile
                key={order.id}
                to={`${base}/order?copy=${order.id}`}
                title={previousOrderLabel(order)}
                subtitle={batches ? (count ? `${count} ${count === 1 ? 'batch' : 'batches'}` : 'No batches to copy') : undefined}
                avatar={<JobIcon job={{ jobType: job?.jobType ?? 'residential' }} />}
                badge={<Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>}
              />
            );
          })}
        </TileGrid>
      )}
    </AppPage>
  );
}
