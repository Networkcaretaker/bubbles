import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleAlert, ListPlus, Scissors, WashingMachine } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { equipmentHooks } from '../../../hooks/equipmentHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard } from '../inspection/Parts';
import { BatchItemList } from './BatchItemList';
import { SplitSteps } from '../inspection/SplitSteps';
import { IssueSteps } from './IssueSteps';
import type { SplitValues } from '../inspection/SplitSteps';
import { QueueSteps } from './QueueSteps';
import type { QueueValues } from './QueueSteps';

// Laundry app → Washing → Counted → a batch (James, 2026-12-07): Split batch (the Inspection split wizard) or Add to
// washing queue (QueueSteps: machine, cycle, loads, recipe, products). Once queued it goes back to the Counted list.
export default function WashingBatch() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const washing = `/laundry-app/${staffId}/washing`;
  const counted = `${washing}/counted`;

  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const { data: parent } = batchHooks.useOne(batch?.parentBatchId ?? undefined); // Holds the last sub-batch number
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: equipment = [] } = equipmentHooks.useList();
  const splitOff = batchHooks.useSplitOff();
  const addToQueue = batchHooks.useAddToQueue();
  const [step, setStep] = useState<'choose' | 'split' | 'queue' | 'issue'>('choose');

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Washing" icon={WashingMachine} back={counted} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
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
    toast.success(`${name} queued for ${equipment.find((machine) => machine.id === values.equipmentId)?.name ?? 'the machine'}`);
    navigate(counted, { replace: true });
  };

  if (step === 'issue') return <IssueSteps batch={batch} section="Washing" reportedBy={member?.name ?? 'staff'} onDone={() => { setStep('choose'); toast.success(`Issue noted on ${batchLabel(batch)}`); }} onCancel={() => setStep('choose')} />;
  if (step === 'split') return <SplitSteps batch={batch} nextCode={nextCode} busy={splitOff.isPending} onSubmit={split} onCancel={() => setStep('choose')} />;
  if (step === 'queue') return <QueueSteps batch={batch} busy={addToQueue.isPending} onSubmit={queue} onCancel={() => setStep('choose')} />;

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
      {batch.status === 'counted' ? (
        <TouchGrid>
          <TouchCard title="Split batch" subtitle="Items for stain treatment, a vendor, hang drying…" icon={Scissors} disabled={lines.length === 0} onClick={() => setStep('split')} />
          <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
          <TouchCard title="Add to washing queue" subtitle="Machine, cycle, loads and products" icon={ListPlus} disabled={lines.length === 0} onClick={() => setStep('queue')} />
        </TouchGrid>
      ) : (
        <EmptyState
          icon={WashingMachine}
          title={`${name} is at ${batchStatusLabel(batch.status)}`}
          message={
            batch.status === 'wash-queue' && batch.queue
              ? `Queued for ${equipment.find((machine) => machine.id === batch.queue?.equipmentId)?.name ?? 'a machine'}.`
              : 'Only Counted batches can be split or queued here.'
          }
        />
      )}
    </>,
    `Counted · ${name}`,
  );
}
