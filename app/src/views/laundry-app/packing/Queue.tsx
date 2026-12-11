import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, CircleCheck, ListOrdered, Printer, Undo2 } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { packageHooks } from '../../../hooks/packageHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { batchLabel, batchStatusLabel, itemCount, packingPosition } from '../../../functions/batch_functions';
import { packageCount } from '../../../functions/package_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';
import { SquareButton } from '../inspection/Parts';
import { useCompletePacking } from '../../../hooks/useCompletePacking';

// Laundry app → Packing → Packing queue (James, 2026-12-09): every batch at Packing, first to pack at the top. Move one
// up or down, take it out (back to Dried or Ironed), open its Packages & labels, or Complete: it's Ready.
export default function PackingQueue() {
  const { staffId } = useParams<{ staffId: string }>();
  const packing = `/laundry-app/${staffId}/packing`;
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
    <AppPage title="Packing queue" icon={ListOrdered} back={packing} subtitle={<p className="truncate text-xs font-medium text-accent-300">First to pack at the top</p>}>
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !queue.length ? (
        <EmptyState icon={ListOrdered} title="Nothing in the queue" message="Add batches from Packing → To pack." />
      ) : (
        queue.map((batch, index) => (
          <div key={batch.id} className="space-y-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-700 font-bold text-accent-100">{index + 1}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-medium text-white">{batchLabel(batch)}</p>
                <p className="truncate text-sm text-accent-300">{describe(batch)}</p>
              </div>
              {index > 0 && (
                <SquareButton label={`Move ${batchLabel(batch)} up`} onClick={() => reorder(batch, queue[index - 1])}>
                  <ArrowUp className="h-5 w-5" />
                </SquareButton>
              )}
              {index < queue.length - 1 && (
                <SquareButton label={`Move ${batchLabel(batch)} down`} onClick={() => reorder(batch, queue[index + 1])}>
                  <ArrowDown className="h-5 w-5" />
                </SquareButton>
              )}
              {batch.queue?.from && (
                <SquareButton label={`Take ${batchLabel(batch)} out of the queue`} onClick={() => takeOut(batch)}>
                  <Undo2 className="h-5 w-5" />
                </SquareButton>
              )}
            </div>
            <div className="flex gap-3">
              <TouchButton icon={Printer} variant="secondary" wide to={`${packing}/batch/${batch.id}/packages`}>
                Packages & labels
              </TouchButton>
              <TouchButton icon={CircleCheck} wide disabled={busy} onClick={() => complete(batch, packagesOf(batch))}>
                Complete
              </TouchButton>
            </div>
          </div>
        ))
      )}
    </AppPage>
  );
}
