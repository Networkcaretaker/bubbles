import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Droplets, Layers, Package, PackageOpen, Plus, Shirt } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { BATCH_STATUS_OPTIONS, BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, isActiveBatch, splitNote } from '../../../functions/batch_functions';
import { isHandedOver, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import type { Batch, BatchStatus } from '../../../types/batch_interface';
import { BatchCard } from '../inspection/Parts';
import { GroupTitle, SearchBox } from './Parts';
import { useRecordPath } from './useRecordPath';

// The Dashboard's buttons for one step (batches?status=…): their own title and icon
const STEP_PAGES: Partial<Record<BatchStatus, { title: string; icon: LucideIcon }>> = {
  treatment: { title: 'Treatment', icon: Droplets },
  ironing: { title: 'Ironing', icon: Shirt },
  packing: { title: 'Packing', icon: Package },
};

// Batches: one work order's (…/orders/{orderId} or work-orders/{orderId}: all of them, B1 first), or from the menu
// (batches) every active one (not Ready), in groups by status; ?status= shows one status (the Dashboard's Treatment,
// Ironing and Packing). A batch at Sorting opens Inspection's item count; later the other statuses open
// their own sections (James, 2026-12-06).
// An order's page has Add batches, which opens Inspection step 3 (Book it in for a Scheduled order).
export default function AppBatches() {
  const { orderId } = useParams<{ orderId?: string }>();
  const [params] = useSearchParams();
  const status = params.get('status') as BatchStatus | null;
  const { base, back } = useRecordPath();
  const forOrder = batchHooks.useForWorkOrder(orderId);
  const active = batchHooks.useActive({ enabled: !orderId });
  const { data: order } = workOrderHooks.useOne(orderId);
  const { data: activeOrders = [] } = workOrderHooks.useActive({ enabled: !orderId });
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');
  const { data: batches, isLoading, error, refetch } = orderId ? forOrder : active;

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const orderById = useMemo(() => new Map(activeOrders.map((entry) => [entry.id, entry])), [activeOrders]);
  const orderOf = (batch: Batch) => (orderId ? order : orderById.get(batch.workOrderId));
  const nameOf = (batch: Batch) => workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId));

  const shown = (batches ?? [])
    .filter((batch) => !status || batch.status === status)
    .filter((batch) => {
      const its = orderOf(batch);
      return matchesSearch(search, batchLabel(batch), nameOf(batch), its && workOrderNumber(its), clientNames.get(batch.clientId));
    });

  // Where a batch opens, by status: the page where its next step is done. Others have no link yet.
  // Sorting: Inspection's item count (James, 2026-12-06). Counted: Washing's batch page, to add it to a wash queue or
  // split it; Wash queue and Washing: Washing → Machines (James, 2026-12-09). Washed: Drying's batch page, to add it
  // to a drying queue, hang dry or split it; Dry queue and Drying: Drying → Machines; Hang drying: Hang drying.
  // Ready to iron: Ironing's batch page; Dried (no ironing): Packing's. Iron queue and Ironing: Ironing → Machines;
  // Ironed: Packing's batch page, to add it to the packing queue. Packing: the packing queue. To vendor: its page in
  // Inspection (as from Inspection → Outsource), with Send to vendor. At vendor: its Outsourcing page, to check it back in.
  const linkFor = (batch: Batch): string | undefined => {
    if (batch.status === 'at-vendor') return `${base}/outsourcing/${batch.id}`;
    if (batch.status === 'packing') return `${base}/packing/queue`;
    if (batch.status === 'sorting' || batch.status === 'to-vendor') return `${base}/inspection/continue/${batch.workOrderId}/batch/${batch.id}`;
    if (batch.status === 'counted') return `${base}/washing/batch/${batch.id}`;
    if (batch.status === 'wash-queue' || batch.status === 'washing') return `${base}/washing/machines`;
    if (batch.status === 'washed') return `${base}/drying/batch/${batch.id}`;
    if (batch.status === 'hang-drying') return `${base}/drying/hang`;
    if (batch.status === 'ready-to-iron') return `${base}/ironing/batch/${batch.id}`;
    if (batch.status === 'dried' || batch.status === 'ironed') return `${base}/packing/batch/${batch.id}`;
    if (batch.status === 'iron-queue' || batch.status === 'ironing') return `${base}/ironing/machines`;
    if (batch.status === 'dry-queue' || batch.status === 'drying') return `${base}/drying/machines`;
    return undefined;
  };

  const card = (batch: Batch) => {
    const its = orderOf(batch);
    // A split shows on both (James, 2026-12-07): "Outsourcing · from B7" first on a sub-batch, "1 split to B7.1" last on its main batch
    const note = splitNote(batch, batches ?? []);
    const summary = (batch.parentBatchId ? [note, batchSummary(batch, its?.bagsCount)] : [batchSummary(batch, its?.bagsCount), note]).filter(Boolean).join(' · ');
    const detail = orderId ? summary : [its && workOrderNumber(its), nameOf(batch), summary].filter(Boolean).join(' · ');
    const link = linkFor(batch);
    const batchCard = (
      <BatchCard
        key={batch.id}
        to={link}
        label={batchLabel(batch)}
        detail={detail}
        badge={<Badge tone={isActiveBatch(batch) ? BATCH_STATUS_TONES[batch.status] : 'muted'}>{batchStatusLabel(batch.status)}</Badge>}
      />
    );
    // Opening one needs the staff member working (James, 2026-12-06): else the Timeclock popup
    return link ? <WorkOnly key={batch.id}>{batchCard}</WorkOnly> : batchCard;
  };

  const step = status ? STEP_PAGES[status] : undefined;
  const title = orderId ? (order ? `${workOrderNumber(order)} ${workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}` : 'Batches') : (step?.title ?? (status ? batchStatusLabel(status) : 'Batches'));
  const subtitle = orderId ? 'Its batches' : status ? `Batches at ${batchStatusLabel(status)}` : 'Active batches, every work order';

  // One order's page (James, 2026-12-06): batches are added in Inspection step 3, not here. Received (none yet):
  // Start a new order; later, until it's handed over: Continue an order. A Scheduled order is booked in first.
  const addButton =
    orderId && order ? (
      order.status === 'scheduled' ? (
        <TouchButton to={`${base}/booking-in/${order.id}`} icon={PackageOpen}>
          Book it in
        </TouchButton>
      ) : order.status === 'received' ? (
        <TouchButton to={`${base}/inspection/new/${order.id}`} icon={Plus}>
          Add batches
        </TouchButton>
      ) : !isHandedOver(order.status) ? (
        <TouchButton to={`${base}/inspection/continue/${order.id}`} icon={Plus}>
          Add batches
        </TouchButton>
      ) : undefined
    ) : undefined;

  return (
    <AppPage title={title} icon={step?.icon ?? Layers} back={back} subtitle={<p className="truncate text-xs font-medium text-accent-300">{subtitle}</p>} buttons={addButton && <WorkOnly>{addButton}</WorkOnly>}>
      <SearchBox value={search} onChange={setSearch} placeholder={orderId ? 'Search batches…' : 'Search batch, client, job or WO number…'} />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Layers} title={search ? 'No batches match your search' : orderId ? 'No batches yet' : 'No batches here right now'} />
      ) : orderId || status ? (
        <div className="flex flex-col gap-3">{shown.map(card)}</div>
      ) : (
        BATCH_STATUS_OPTIONS.filter((option) => option.value !== 'ready').map(({ value, label }) => {
          const group = shown.filter((batch) => batch.status === value);
          if (!group.length) return null;
          return (
            <div key={value} className="flex flex-col gap-3">
              <GroupTitle title={label} count={group.length} />
              {group.map(card)}
            </div>
          );
        })
      )}
    </AppPage>
  );
}
