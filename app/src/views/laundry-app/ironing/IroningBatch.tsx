import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ListPlus, Scissors, Shirt } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { equipmentHooks } from '../../../hooks/equipmentHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount, needsIroning } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard } from '../inspection/Parts';
import { BatchItemList } from '../washing/BatchItemList';
import { SplitSteps } from '../inspection/SplitSteps';
import type { SplitValues } from '../inspection/SplitSteps';
import { QueueSteps } from '../washing/QueueSteps';
import type { QueueValues } from '../washing/QueueSteps';

// Laundry app → Ironing → Dried → a batch (James, 2026-12-08): Split batch (the Inspection split wizard) or Add to
// ironing queue (QueueSteps for irons: iron and program). Once queued it goes back to the Dried list.
export default function IroningBatch() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const ironing = `/laundry-app/${staffId}/ironing`;
  const dried = `${ironing}/dried`;

  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const { data: parent } = batchHooks.useOne(batch?.parentBatchId ?? undefined); // Holds the last sub-batch number
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const splitOff = batchHooks.useSplitOff();
  const addToQueue = batchHooks.useAddToQueue();
  const [step, setStep] = useState<'choose' | 'split' | 'queue'>('choose');

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Ironing" icon={Shirt} back={dried} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, 'Loading');
  if (error || !batch) return page(<ErrorState message={error?.message ?? 'Batch not found.'} onRetry={() => refetch()} />, 'Not found');

  const name = batchLabel(batch);
  const mainBatch = batch.parentBatchId ? parent : batch;
  const nextCode = `B${batch.number}.${(mainBatch?.lastSubNumber ?? 0) + 1}`;

  const split = async (values: SplitValues) => {
    let created;
    try {
      created = await splitOff.mutateAsync({ sourceId: batch.id, ...values });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(`${batchLabel(created)} made: ${plural(itemCount(created.itemLines ?? []), 'item')}`);
    setStep('choose');
  };

  const queue = async (values: QueueValues) => {
    try {
      await addToQueue.mutateAsync({ batchId: batch.id, queue: values });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(`${name} queued for ${equipment.find((machine) => machine.id === values.equipmentId)?.name ?? 'the iron'}`);
    navigate(dried, { replace: true });
  };

  if (step === 'split') return <SplitSteps batch={batch} nextCode={nextCode} busy={splitOff.isPending} onSubmit={split} onCancel={() => setStep('choose')} />;
  if (step === 'queue') return <QueueSteps batch={batch} kind="iron" busy={addToQueue.isPending} onSubmit={queue} onCancel={() => setStep('choose')} />;

  const lines = batch.itemLines ?? [];
  return page(
    <>
      {order && <JobHeader job={job} clientName={client?.name} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`} compact />}
      <BatchCard
        label={name}
        detail={[batchSummary(batch, order?.bagsCount), plural(itemCount(lines), 'item'), batch.loads ? plural(batch.loads, 'load') : ''].filter(Boolean).join(' · ')}
        badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
      />
      <BatchItemList lines={lines} />
      {batch.status === 'dried' && !needsIroning(batch, new Map(services.map((service) => [service.id, service]))) ? (
        // No ironing service on it (James, 2026-12-09): it goes to Packing instead
        <EmptyState icon={Shirt} title="No ironing on these items" message={`${name} goes to Packing.`} />
      ) : batch.status === 'dried' ? (
        <TouchGrid>
          <TouchCard title="Split batch" subtitle="Items to iron separately" icon={Scissors} disabled={lines.length === 0} onClick={() => setStep('split')} />
          <TouchCard title="Add to ironing queue" subtitle="Iron and program" icon={ListPlus} disabled={lines.length === 0} onClick={() => setStep('queue')} />
        </TouchGrid>
      ) : (
        <EmptyState
          icon={Shirt}
          title={`${name} is at ${batchStatusLabel(batch.status)}`}
          message={
            batch.status === 'iron-queue' && batch.queue
              ? `Queued for ${equipment.find((machine) => machine.id === batch.queue?.equipmentId)?.name ?? 'an iron'}.`
              : 'Only Dried batches can be split or queued here.'
          }
        />
      )}
    </>,
    `Dried · ${name}`,
  );
}
