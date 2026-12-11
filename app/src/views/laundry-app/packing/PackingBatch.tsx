import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleAlert, ListOrdered, ListPlus, Package, Scissors, Shirt } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount, needsIroning, readyToPack } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard } from '../inspection/Parts';
import { BatchItemList } from '../washing/BatchItemList';
import { SplitSteps } from '../inspection/SplitSteps';
import { IssueSteps } from '../washing/IssueSteps';
import type { SplitValues } from '../inspection/SplitSteps';

// Laundry app → Packing → To pack → a batch (James, 2026-12-09): Add to packing queue (no machine: it joins the end
// of the one queue, at Packing, remembering where it came from so Take out can send it back). A Dried batch that has
// ironing on it after all (e.g. its services changed) offers Move to Ready to iron (James, 2026-12-09).
// Split batch too (James, 2026-12-09): a stain found when folding (→ Treatment), items to rewash (→ Counted)…
export default function PackingBatch() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const packing = `/laundry-app/${staffId}/packing`;
  const toPack = `${packing}/to-pack`;

  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const { data: parent } = batchHooks.useOne(batch?.parentBatchId ?? undefined); // Holds the last sub-batch number
  const splitOff = batchHooks.useSplitOff();
  const [splitting, setSplitting] = useState(false);
  const [reporting, setReporting] = useState(false); // Report an issue (James, 2026-12-09)
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: services = [] } = serviceHooks.useList();
  const addToQueue = batchHooks.useAddToQueue();
  const update = batchHooks.useUpdate();

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Packing" icon={Package} back={toPack} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, 'Loading');
  if (error || !batch) return page(<ErrorState message={error?.message ?? 'Batch not found.'} onRetry={() => refetch()} />, 'Not found');

  const name = batchLabel(batch);
  const lines = batch.itemLines ?? [];
  const toIron = batch.status === 'dried' && needsIroning(batch, new Map(services.map((service) => [service.id, service])));
  const canQueue = readyToPack(batch) && !toIron;

  const moveToIron = async () => {
    try {
      await update.mutateAsync({ id: batch.id, changes: { status: 'ready-to-iron' } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${name} moved to Ready to iron`);
    navigate(toPack, { replace: true });
  };

  const queue = async () => {
    try {
      await addToQueue.mutateAsync({
        batchId: batch.id,
        queue: { kind: 'pack', equipmentId: '', machineProgram: '', washProgramId: null, products: [], loads: batch.loads && batch.loads > 0 ? batch.loads : 1, from: batch.status },
      });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${name} is in the packing queue`);
    navigate(toPack, { replace: true });
  };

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
    setSplitting(false);
  };

  if (reporting) return <IssueSteps batch={batch} section="Packing" reportedBy={member?.name ?? 'staff'} onDone={() => { setReporting(false); toast.success(`Issue noted on ${batchLabel(batch)}`); }} onCancel={() => setReporting(false)} />;
  if (splitting) return <SplitSteps batch={batch} nextCode={nextCode} busy={splitOff.isPending} onSubmit={split} onCancel={() => setSplitting(false)} />;

  return page(
    <>
      {order && <JobHeader job={job} clientName={client?.name} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`} compact />}
      <BatchCard
        label={name}
        detail={[batchSummary(batch, order?.bagsCount), plural(itemCount(lines), 'item'), batch.loads ? plural(batch.loads, 'load') : ''].filter(Boolean).join(' · ')}
        badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
      />
      <BatchItemList lines={lines} />
      {toIron ? (
        <>
          <EmptyState icon={Package} title="These items need ironing" message={`${name} has an ironing service. Move it to Ready to iron.`} />
          <TouchGrid>
            <TouchCard title="Move to Ready to iron" subtitle="It goes to Ironing" icon={Shirt} disabled={update.isPending} onClick={moveToIron} />
          </TouchGrid>
        </>
      ) : canQueue ? (
        <TouchGrid>
          <TouchCard title="Split batch" subtitle="A stain found, items to rewash…" icon={Scissors} disabled={lines.length === 0} onClick={() => setSplitting(true)} />
          <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setReporting(true)} />
          <TouchCard title="Add to packing queue" subtitle="It joins the end of the queue" icon={ListPlus} disabled={addToQueue.isPending || lines.length === 0} onClick={queue} />
        </TouchGrid>
      ) : batch.status === 'packing' ? (
        <TouchGrid>
          <TouchCard title="Split batch" subtitle="A stain found, items to rewash…" icon={Scissors} disabled={lines.length === 0} onClick={() => setSplitting(true)} />
          <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setReporting(true)} />
          <TouchCard to={`${packing}/queue`} title="In the packing queue" subtitle="Open the packing queue" icon={ListOrdered} />
        </TouchGrid>
      ) : (
        <EmptyState
          icon={Package}
          title={`${name} is at ${batchStatusLabel(batch.status)}`}
          message={batch.status === 'ready-to-iron' ? 'It needs ironing first (Ironing → Ready to iron).' : 'Only Dried and Ironed batches can be packed.'}
        />
      )}
    </>,
    `To pack · ${name}`,
  );
}
