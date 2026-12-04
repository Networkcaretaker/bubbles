import { useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, Plus, RotateCcw } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { batchLabel, batchSummary } from '../../../functions/batch_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';
import { OrderDetails } from '../booking-in/Parts';
import { BatchSteps } from './BatchSteps';
import type { BatchStepValues } from './BatchSteps';
import { BatchAdded, BatchCard } from './Parts';

// Laundry app → Inspection → Continue an order, step 3 (Feature Phase 9, James 2026-12-04), for one Processing work
// order: its batches still at Sorting, and Add batch (BatchSteps: name → colour → bags). A batch added here is saved
// straight away (the order has already started), at Sorting, then Add another batch or Continue. Choosing a batch to
// inspect its items comes next.
export default function InspectionContinueOrder() {
  const { staffId, orderId } = useParams<{ staffId: string; orderId: string }>();
  const inspection = `/laundry-app/${staffId}/inspection`;

  const { data: order, isLoading, error, refetch } = workOrderHooks.useOne(orderId);
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  const { data: client } = clientHooks.useOne(order?.clientId);
  const batches = batchHooks.useForWorkOrder(orderId);
  const createBatch = batchHooks.useCreate();

  const [step, setStep] = useState<'list' | 'batch' | 'added'>('list');
  const [added, setAdded] = useState<Batch | null>(null);

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage title="Inspection" icon={RotateCcw} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>} back={back}>
      {children}
    </AppPage>
  );

  if (isLoading || batches.isLoading) return page(<LoadingState />, `${inspection}/continue`, 'Loading');
  if (error || !order) return page(<ErrorState message={error?.message ?? 'Work order not found.'} onRetry={() => refetch()} />, `${inspection}/continue`, 'Not found');
  if (batches.error) return page(<ErrorState message={batches.error.message} onRetry={() => batches.refetch()} />, `${inspection}/continue`, 'Batches');

  const bagsCount = order.bagsCount ?? 0;
  const all = batches.data ?? [];
  const toSort = all.filter((batch) => batch.status === 'sorting');
  const sorted = all.filter((batch) => batch.status !== 'sorting' && batch.status !== 'rejoined').length;

  const add = async (values: BatchStepValues) => {
    let created;
    try {
      created = await createBatch.mutateAsync({ workOrderId: order.id, ...values, tag: '', loads: null, weightKg: null });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(`${batchLabel(created)} added`);
    setAdded(created);
    setStep('added');
  };

  if (step === 'batch') {
    return (
      <BatchSteps
        number={`B${(order.lastBatchNumber ?? 0) + 1}`}
        bagsCount={bagsCount}
        initial={{ name: '', colour: null, bagNumbers: [] }}
        mode="add"
        busy={createBatch.isPending}
        onSubmit={add}
        onCancel={() => setStep('list')}
      />
    );
  }

  if (step === 'added' && added) {
    return page(
      <BatchAdded title={`${batchLabel(added)} added`} detail={batchSummary(added, bagsCount)}>
        <TouchGrid>
          <TouchCard title="Add another batch" icon={Plus} onClick={() => setStep('batch')} />
          <TouchCard title="Continue" subtitle={`${toSort.length} ${toSort.length === 1 ? 'batch' : 'batches'} to sort`} icon={ArrowRight} onClick={() => setStep('list')} />
        </TouchGrid>
      </BatchAdded>,
      () => setStep('list'),
      'Batch added',
    );
  }

  return page(
    <>
      <OrderDetails order={order} job={job} clientName={client?.name} standing />
      {order.status !== 'processing' && <p className="text-warning-300">{workOrderNumber(order)} isn’t Processing any more.</p>}
      <p className="text-lg font-medium text-white">Batches to sort</p>
      {toSort.length > 0 ? (
        <div className="space-y-3">
          {toSort.map((batch) => (
            <BatchCard key={batch.id} label={batchLabel(batch)} detail={batchSummary(batch, bagsCount)} badge={<Badge tone="muted">Sorting</Badge>} />
          ))}
        </div>
      ) : (
        <EmptyState icon={RotateCcw} title="Every batch has been sorted" message="Add a batch if more laundry needs sorting." />
      )}
      {sorted > 0 && <p className="text-sm text-accent-300">{sorted} {sorted === 1 ? 'batch has' : 'batches have'} already been sorted.</p>}
      <TouchButton icon={Plus} variant="secondary" wide disabled={order.status === 'collected' || order.status === 'delivered'} onClick={() => setStep('batch')}>
        Add a batch
      </TouchButton>
    </>,
    `${inspection}/continue`,
    'Step 3 · Batches',
  );
}
