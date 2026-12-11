import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, CircleCheck, ListOrdered, Undo2 } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { batchHooks } from '../../hooks/batchHooks';
import { packageHooks } from '../../hooks/packageHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { useCompletePacking } from '../../hooks/useCompletePacking';
import { batchLabel, batchStatusLabel, itemCount, packingPosition } from '../../functions/batch_functions';
import { packageCount } from '../../functions/package_functions';
import { plural } from '../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { Batch } from '../../types/batch_interface';

// Batches → Packing queue (James, 2026-12-11), as the Laundry app's Packing → Packing queue: every batch at Packing,
// first to pack at the top. Move one up or down, take it out (back to Dried or Ironed), open the batch (its Packing
// section has the packages and labels), or Complete: it's Ready. Batches join it from their Workflow section.
export default function PackingQueue() {
  const navigate = useNavigate();
  const { data: queued = [], isLoading, error, refetch } = batchHooks.useWithStatus('packing');
  const { data: lines = [] } = packageHooks.useList();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const swap = batchHooks.useSwapQueue();
  const unqueue = batchHooks.useRemoveFromQueue();
  const { complete, busy } = useCompletePacking();

  const queue = useMemo(() => [...queued].sort((a, b) => packingPosition(a) - packingPosition(b)), [queued]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const packagesOf = (batch: Batch) => packageCount(lines.filter((line) => line.batchId === batch.id));

  // "WO-0165 · Babiana · 12 items · 3 packages"
  const describe = (batch: Batch) => {
    const order = orderById.get(batch.workOrderId);
    const packages = packagesOf(batch);
    return [
      order && workOrderNumber(order),
      workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId)),
      plural(itemCount(batch.itemLines ?? []), 'item'),
      packages ? plural(packages, 'package') : 'no packages yet',
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const reorder = async (a: Batch, b: Batch) => {
    try {
      await swap.mutateAsync({ a, b, positions: [packingPosition(a), packingPosition(b)] });
    } catch {
      // The error message is shown automatically
    }
  };

  const takeOut = async (batch: Batch) => {
    const from = batch.queue?.from;
    if (!from) return;
    const label = batchLabel(batch);
    const confirmed = await confirmDialog({ title: `Take ${label} out of the queue?`, message: `It goes back to ${batchStatusLabel(from)}.`, confirmLabel: 'Take out' });
    if (!confirmed) return;
    try {
      await unqueue.mutateAsync(batch);
    } catch {
      return;
    }
    toast.success(`${label} is back in ${batchStatusLabel(from)}`);
  };

  return (
    <Page
      title="Packing queue"
      icon={ListOrdered}
      subtitle={<p className="text-xs text-accent-300">First to pack at the top</p>}
      actions={<IconButton icon={ArrowLeft} label="Back to batches" onClick={() => navigate('/batches')} />}
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !queue.length ? (
        <EmptyState icon={ListOrdered} title="Nothing in the packing queue" message="Dried and Ironed batches join it from their page (Workflow → Add to packing queue)." />
      ) : (
        queue.map((batch, index) => (
          <Panel key={batch.id}>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-accent-100">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <Link to={`/batches/${batch.id}`} className="block truncate font-bold text-white hover:text-accent-300">
                  {batchLabel(batch)}
                </Link>
                <p className="truncate text-xs text-accent-300">{describe(batch)}</p>
              </div>
              {index > 0 && <IconButton icon={ArrowUp} label={`Move ${batchLabel(batch)} up`} onClick={() => reorder(batch, queue[index - 1])} disabled={swap.isPending} />}
              {index < queue.length - 1 && <IconButton icon={ArrowDown} label={`Move ${batchLabel(batch)} down`} onClick={() => reorder(batch, queue[index + 1])} disabled={swap.isPending} />}
              {batch.queue?.from && <IconButton icon={Undo2} label={`Take ${batchLabel(batch)} out of the queue`} onClick={() => takeOut(batch)} disabled={unqueue.isPending} />}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="secondary" onClick={() => navigate(`/batches/${batch.id}`)}>
                Packages & labels
              </Button>
              <Button icon={CircleCheck} onClick={() => complete(batch, packagesOf(batch))} loading={busy}>
                Complete: Ready
              </Button>
            </div>
          </Panel>
        ))
      )}
    </Page>
  );
}
