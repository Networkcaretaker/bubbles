import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { CircleStop, Shirt } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { EmptyState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { batchLabel, itemCount } from '../../../functions/batch_functions';
import { formatStepTime } from '../../../functions/process_step_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';
import type { ProcessStep } from '../../../types/process_step_interface';

// Laundry app → Drying → Hang drying (James, 2026-12-08): every batch hanging to dry (a running Hang dry step),
// longest hanging first, with who hung it and when. Finish ends the step: the batch moves on to Dried.
export default function HangDrying() {
  const { staffId } = useParams<{ staffId: string }>();
  const drying = `/laundry-app/${staffId}/drying`;
  const { data: running = [], isLoading } = processStepHooks.useRunning();
  const active = batchHooks.useActive();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const finishStep = processStepHooks.useFinish();

  const batchById = useMemo(() => new Map((active.data ?? []).map((batch) => [batch.id, batch])), [active.data]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const hanging = running.filter((step) => step.type === 'hang-dry').sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  const names = (step: ProcessStep) => step.batches.map((entry) => (batchById.get(entry.batchId) ? batchLabel(batchById.get(entry.batchId) as Batch) : 'Batch')).join(', ');

  const finish = async (step: ProcessStep) => {
    const label = names(step);
    const confirmed = await confirmDialog({ title: `${label}: dry?`, message: `Hang drying of ${label} is finished. It moves on to Dried.`, confirmLabel: 'Finish' });
    if (!confirmed) return;
    try {
      await finishStep.mutateAsync(step.id);
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${label} is dried`);
  };

  return (
    <AppPage title="Hang drying" icon={Shirt} back={drying} subtitle={<p className="truncate text-xs font-medium text-accent-300">Batches hanging to dry</p>}>
      {isLoading ? (
        <LoadingState />
      ) : !hanging.length ? (
        <EmptyState icon={Shirt} title="Nothing hanging" message="Hang dry a batch from Drying → Washed." />
      ) : (
        hanging.map((step) => {
          const first = batchById.get(step.batches[0]?.batchId ?? '');
          const order = first && orderById.get(first.workOrderId);
          const detail = [
            order && workOrderNumber(order),
            first && workOrderName(jobById.get(first.clientJobId), clientNames.get(first.clientId)),
            first && plural(itemCount(first.itemLines ?? []), 'item'),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div key={step.id} className="flex items-center gap-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
                <Shirt className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-medium text-white">{names(step)}</p>
                {detail && <p className="truncate text-sm text-accent-300">{detail}</p>}
                <p className="truncate text-sm text-accent-300">{`Hung ${formatStepTime(step.startedAt)} · ${step.operator.name}`}</p>
              </div>
              <TouchButton icon={CircleStop} onClick={() => finish(step)} disabled={finishStep.isPending}>
                Finish
              </TouchButton>
            </div>
          );
        })
      )}
    </AppPage>
  );
}
