import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCheck, Package, Sparkles, Truck, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount, needsIroning, readyToPack, splitNote } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import type { Batch, BatchStatus } from '../../../types/batch_interface';
import type { WorkOrder } from '../../../types/work_order_interface';
import { GroupTitle, SearchBox } from '../records/Parts';
import { BatchCard, DueCountdown } from './Parts';

const PAGES: Partial<Record<BatchStatus, { title: string; subtitle: string; icon: LucideIcon; empty: string }>> = {
  counted: { title: 'Counted', subtitle: 'Counted batches, by work order', icon: CheckCheck, empty: 'No counted batches' },
  washed: { title: 'Washed', subtitle: 'Washed batches, by work order', icon: Sparkles, empty: 'No washed batches' },
  dried: { title: 'Dried', subtitle: 'Dried batches, by work order', icon: Wind, empty: 'No dried batches' },
  'to-vendor': { title: 'Outsourcing', subtitle: 'To vendor: waiting to be sent', icon: Truck, empty: 'Nothing waiting to go to a vendor' },
};

// Laundry app → Inspection → Counted / Outsourcing (James, 2026-12-07): every batch at one status. Counted batches are
// grouped by work order (soonest due first); To vendor ones are one list, soonest due first, with their work order on
// each card. A batch opens its item count page (check or correct the count, split items off).
// from="washing" (Washing → Counted, James 2026-12-07): the same list, Back to Washing, and a batch opens Washing's
// batch page (Split batch, Add to washing queue). from="drying" (Drying → Washed, James 2026-12-08): likewise, with
// Drying's batch page (Split batch, Add to drying queue, Hang dry). from="ironing" (Ironing → Dried): Ironing's batch
// page (Split batch, Add to ironing queue), only for batches that need ironing (James, 2026-12-09); the others go to
// Packing, with a line saying how many. from="packing" (Packing → To pack, James 2026-12-09): Ironed batches and the
// Dried ones that need no ironing, opening Packing's batch page (Add to packing queue).
export default function InspectionStatusBatches({ status, from = 'inspection' }: { status: BatchStatus; from?: 'inspection' | 'washing' | 'drying' | 'ironing' | 'packing' }) {
  const { staffId } = useParams<{ staffId: string }>();
  const inspection = `/laundry-app/${staffId}/inspection`;
  const backTo = `/laundry-app/${staffId}/${from}`;

  const page =
    from === 'packing'
      ? { title: 'To pack', subtitle: 'Dried and ironed batches, by work order', icon: Package, empty: 'Nothing to pack' }
      : PAGES[status] ?? { title: batchStatusLabel(status), subtitle: '', icon: CheckCheck, empty: 'No batches' };
  const byOrder = status === 'counted' || status === 'washed' || status === 'dried';

  const { data: all, isLoading: batchesLoading, error, refetch } = batchHooks.useWithStatus(status);
  const ironingOnly = from === 'ironing';
  const packing = from === 'packing';
  const ironed = batchHooks.useWithStatus('ironed', { enabled: packing });
  const { data: services = [], isLoading: servicesLoading } = serviceHooks.useList({ enabled: ironingOnly || packing });
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const batches = useMemo(() => {
    if (ironingOnly) return all?.filter((batch) => needsIroning(batch, serviceById));
    if (packing) return all && [...all, ...(ironed.data ?? [])].filter((batch) => readyToPack(batch, serviceById));
    return all;
  }, [all, ironed.data, ironingOnly, packing, serviceById]);
  const noIroning = ironingOnly ? (all?.length ?? 0) - (batches?.length ?? 0) : 0;
  const isLoading = batchesLoading || ((ironingOnly || packing) && servicesLoading) || (packing && ironed.isLoading);
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const nameOf = (order: Pick<WorkOrder, 'clientJobId' | 'clientId'>) => workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId));
  const dueOf = (batch: Batch) => orderById.get(batch.workOrderId)?.dueDate ?? '9999';

  const shown = (batches ?? [])
    .filter((batch) => {
      const order = orderById.get(batch.workOrderId);
      return matchesSearch(search, batchLabel(batch), order && workOrderNumber(order), nameOf(batch), clientNames.get(batch.clientId));
    })
    .sort((a, b) => dueOf(a).localeCompare(dueOf(b)));

  const card = (batch: Batch, withOrder: boolean) => {
    const order = orderById.get(batch.workOrderId);
    const note = splitNote(batch, batches ?? []);
    const detail = [
      withOrder && order && workOrderNumber(order),
      withOrder && nameOf(batch),
      batch.parentBatchId && note,
      batchSummary(batch, order?.bagsCount),
      plural(itemCount(batch.itemLines ?? []), 'item'),
      !batch.parentBatchId && note,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <BatchCard
        key={batch.id}
        to={from !== 'inspection' ? `${backTo}/batch/${batch.id}` : `${inspection}/continue/${batch.workOrderId}/batch/${batch.id}`}
        label={batchLabel(batch)}
        detail={detail}
        badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
      />
    );
  };

  // Counted: one group per work order, in the order of the (already sorted) batches
  const groups: { orderId: string; batches: Batch[] }[] = [];
  for (const batch of shown) {
    const group = groups.find((entry) => entry.orderId === batch.workOrderId);
    if (group) group.batches.push(batch);
    else groups.push({ orderId: batch.workOrderId, batches: [batch] });
  }

  return (
    <AppPage title={page.title} icon={page.icon} back={backTo} subtitle={<p className="truncate text-xs font-medium text-accent-300">{page.subtitle}</p>}>
      {!isLoading && noIroning > 0 && (
        <p className="text-sm text-accent-300">{`${noIroning} dried ${noIroning === 1 ? 'batch needs' : 'batches need'} no ironing: ${noIroning === 1 ? 'it goes' : 'they go'} to Packing.`}</p>
      )}
      {(batches ?? []).length > 0 && <SearchBox value={search} onChange={setSearch} placeholder="Search batch, client, job or WO number…" />}
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={page.icon} title={search ? 'No batches match your search' : page.empty} />
      ) : byOrder ? (
        groups.map(({ orderId, batches: group }) => {
          const order = orderById.get(orderId);
          return (
            <div key={orderId} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <GroupTitle title={order ? `${workOrderNumber(order)} ${nameOf(order)}` : 'Work order'} count={group.length} />
                {order && <DueCountdown order={order} />}
              </div>
              {group.map((batch) => card(batch, false))}
            </div>
          );
        })
      ) : (
        <div className="flex flex-col gap-3">{shown.map((batch) => card(batch, true))}</div>
      )}
    </AppPage>
  );
}
