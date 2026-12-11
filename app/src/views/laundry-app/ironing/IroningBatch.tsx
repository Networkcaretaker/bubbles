import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleAlert, ListPlus, Package, Scissors, Shirt } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { equipmentHooks } from '../../../hooks/equipmentHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, driedStatus, itemCount, needsIroning } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard } from '../inspection/Parts';
import { BatchItemList } from '../washing/BatchItemList';
import { SplitSteps } from '../inspection/SplitSteps';
import { IssueSteps } from '../washing/IssueSteps';
import type { SplitValues } from '../inspection/SplitSteps';
import { QueueSteps } from '../washing/QueueSteps';
import type { QueueValues } from '../washing/QueueSteps';

// Laundry app → Ironing → Ready to iron → a batch (James, 2026-12-08 / 09): Split batch (the Inspection split wizard)
// or Add to ironing queue (QueueSteps for irons: iron and program). Once queued it goes back to the list.
// After a split, a batch left with no ironing (or a sub-batch made without any) moves to Dried, for Packing. A batch
// at Ready to iron with no ironing on it (e.g. its services changed) offers Move to Dried.
export default function IroningBatch() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const ironing = `/laundry-app/${staffId}/ironing`;
  const readyList = `${ironing}/ready`;

  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const { data: parent } = batchHooks.useOne(batch?.parentBatchId ?? undefined); // Holds the last sub-batch number
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const splitOff = batchHooks.useSplitOff();
  const addToQueue = batchHooks.useAddToQueue();
  const update = batchHooks.useUpdate();
  const [step, setStep] = useState<'choose' | 'split' | 'queue' | 'issue'>('choose');

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Ironing" icon={Shirt} back={readyList} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, 'Loading');
  if (error || !batch) return page(<ErrorState message={error?.message ?? 'Batch not found.'} onRetry={() => refetch()} />, 'Not found');

  const name = batchLabel(batch);
  const serviceById = new Map(services.map((service) => [service.id, service]));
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
    // Whichever part has no ironing left goes on to Dried (Packing)
    const { data: source } = await refetch();
    for (const part of [created, source]) {
      if (part?.status === 'ready-to-iron' && driedStatus(part, serviceById) === 'dried') {
        try {
          await update.mutateAsync({ id: part.id, changes: { status: 'dried' } });
          toast.success(`${batchLabel(part)} has no ironing: moved to Dried, for Packing`);
        } catch {
          // The error message is shown automatically
        }
      }
    }
    setStep('choose');
  };

  const moveToDried = async () => {
    try {
      await update.mutateAsync({ id: batch.id, changes: { status: 'dried' } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${name} moved to Dried, for Packing`);
    navigate(readyList, { replace: true });
  };

  const queue = async (values: QueueValues) => {
    try {
      await addToQueue.mutateAsync({ batchId: batch.id, queue: values });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(`${name} queued for ${equipment.find((machine) => machine.id === values.equipmentId)?.name ?? 'the iron'}`);
    navigate(readyList, { replace: true });
  };

  if (step === 'issue') return <IssueSteps batch={batch} section="Ironing" reportedBy={member?.name ?? 'staff'} onDone={() => { setStep('choose'); toast.success(`Issue noted on ${batchLabel(batch)}`); }} onCancel={() => setStep('choose')} />;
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
      {batch.status === 'ready-to-iron' && !needsIroning(batch, serviceById) ? (
        <>
          <EmptyState icon={Shirt} title="No ironing on these items" message={`${name} doesn’t need ironing. Move it to Dried, for Packing.`} />
          <TouchGrid>
            <TouchCard title="Move to Dried" subtitle="Ready for folding and packing" icon={Package} disabled={update.isPending} onClick={moveToDried} />
          </TouchGrid>
        </>
      ) : batch.status === 'ready-to-iron' ? (
        <TouchGrid>
          <TouchCard title="Split batch" subtitle="Items to iron separately" icon={Scissors} disabled={lines.length === 0} onClick={() => setStep('split')} />
          <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
          <TouchCard title="Add to ironing queue" subtitle="Iron and program" icon={ListPlus} disabled={lines.length === 0} onClick={() => setStep('queue')} />
        </TouchGrid>
      ) : (
        <EmptyState
          icon={Shirt}
          title={`${name} is at ${batchStatusLabel(batch.status)}`}
          message={
            batch.status === 'iron-queue' && batch.queue
              ? `Queued for ${equipment.find((machine) => machine.id === batch.queue?.equipmentId)?.name ?? 'an iron'}.`
              : 'Only Ready to iron batches can be split or queued here.'
          }
        />
      )}
    </>,
    `Ready to iron · ${name}`,
  );
}
