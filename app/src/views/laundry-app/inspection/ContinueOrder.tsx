import { useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ChevronUp, CircleAlert, Hash, Layers2, Plus, RotateCcw } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { batchSetHooks, itemHooks } from '../../../hooks/catalogHooks';
import { useAddBatches } from '../../../hooks/useAddBatches';
import type { BatchToAdd } from '../../../hooks/useAddBatches';
import { batchesText } from '../../../functions/batch_set_functions';
import type { BatchSet } from '../../../types/batch_set_interface';
import { BatchSetSteps } from './BatchSetSteps';
import { IssueSteps } from '../washing/IssueSteps';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, countedItems, fullItemCount, itemCount, splitNote } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';
import { OrderDetails } from '../booking-in/Parts';
import { BatchSteps } from './BatchSteps';
import type { BatchStepValues } from './BatchSteps';
import { BatchAdded, BatchCard, ExpectedCounted } from './Parts';

// Laundry app → Inspection → Continue an order, step 3 (Feature Phase 9, James 2026-12-04), for one Processing work
// order: its batches still at Sorting, and Add batch (BatchSteps: name → colour → bags). A batch added here is saved
// straight away (the order has already started), at Sorting, then Add another batch or Continue. Tapping a batch
// opens its items to count (BatchItems.tsx).
// Add a batch set (James, 2026-12-12; BatchSetSteps): all its batches with their items counted, saved straight away.
export default function InspectionContinueOrder() {
  const { staffId, orderId } = useParams<{ staffId: string; orderId: string }>();
  const inspection = `/laundry-app/${staffId}/inspection`;

  const { data: order, isLoading, error, refetch } = workOrderHooks.useOne(orderId);
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  const { data: client } = clientHooks.useOne(order?.clientId);
  const batches = batchHooks.useForWorkOrder(orderId);
  const createBatch = batchHooks.useCreate();
  const updateOrder = workOrderHooks.useUpdate();
  const { data: member } = staffHooks.useOneNamed(staffId);

  const [step, setStep] = useState<'list' | 'batch' | 'added' | 'issue' | 'set'>('list');
  const { data: batchSets = [] } = batchSetHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const { add: addBatches, busy: addingSet } = useAddBatches();
  const [added, setAdded] = useState<Batch | null>(null);
  const [showSorted, setShowSorted] = useState(false);

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage title="Inspection" icon={RotateCcw} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>} back={back}>
      {children}
    </AppPage>
  );

  if (isLoading || batches.isLoading) return page(<LoadingState />, `${inspection}/continue`, 'Loading');
  if (error || !order) return page(<ErrorState message={error?.message ?? 'Work order not found.'} onRetry={() => refetch()} />, `${inspection}/continue`, 'Not found');
  if (batches.error) return page(<ErrorState message={batches.error.message} onRetry={() => batches.refetch()} />, `${inspection}/continue`, 'Batches');

  const bagsCount = order.bagsCount ?? 0;
  const usableSets = batchSets.some((set) => set.status === 'active' && set.batches.length > 0);
  const all = batches.data ?? [];
  const toSort = all.filter((batch) => batch.status === 'sorting');
  // Already counted (any later status), e.g. to fix a miscount: a sock found in a duvet cover after washing
  const sortedBatches = all.filter((batch) => batch.status !== 'sorting' && batch.status !== 'rejoined');
  const sorted = sortedBatches.length;
  // A sorted batch's card (James, 2026-12-07): a main batch counts the items split off too, and both show the split:
  // "Whites · Bag 7 of 8 · 1 item · 1 split to B7.1" / "Outsourcing · from B7 · Whites · Bag 7 of 8 · 1 item"
  const sortedDetail = (batch: Batch) => {
    const note = splitNote(batch, all);
    const items = plural(fullItemCount(batch, all), 'item');
    return (batch.parentBatchId ? [note, batchSummary(batch, bagsCount), items] : [batchSummary(batch, bagsCount), items, note]).filter(Boolean).join(' · ');
  };

  // The items counted in all the batches, and copying that total to the work order's items count (James,
  // 2026-12-11, as the admin work order's "Set the work order's items to …"): shown when it's not set or differs
  const counted = countedItems(all);
  const itemsDiffer = counted > 0 && order.itemsCount !== counted;
  const setItems = async () => {
    try {
      await updateOrder.mutateAsync({ id: order.id, changes: { itemsCount: counted } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${workOrderNumber(order)}: items set to ${counted}`);
  };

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

  // Report an issue with the order (James, 2026-12-11): noted on the work order
  if (step === 'issue') {
    return (
      <IssueSteps
        order={order}
        batches={all}
        section="Inspection"
        reportedBy={member?.name ?? 'staff'}
        onDone={() => {
          setStep('list');
          toast.success(`Issue noted on ${workOrderNumber(order)}`);
        }}
        onCancel={() => setStep('list')}
      />
    );
  }

  // A batch set: all its batches at once, then back to the list (their items are already counted; change any there)
  if (step === 'set') {
    const addSet = async (toAdd: BatchToAdd[], set: BatchSet) => {
      const result = await addBatches(order.id, toAdd);
      if (result.failed) {
        if (result.made.length) toast.error(`Stopped after ${result.made.length} of ${toAdd.length} batches. Add the rest one at a time.`);
        if (result.made.length) setStep('list');
        return;
      }
      toast.success(`${batchesText(result.made.length)} added from ${set.name}`);
      setStep('list');
    };
    return (
      <BatchSetSteps
        firstNumber={(order.lastBatchNumber ?? 0) + 1}
        bagsCount={bagsCount}
        sets={batchSets}
        items={items}
        busy={addingSet}
        finishLabel={(count) => `Add ${batchesText(count)}`}
        onSubmit={addSet}
        onCancel={() => setStep('list')}
      />
    );
  }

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
      <ExpectedCounted order={order} batches={all} />
      {/* Add a batch above the batches (James, 2026-12-06), and Report an issue with the order (James, 2026-12-11) */}
      <TouchGrid>
        <TouchCard
          title="Add a batch"
          subtitle="Name, colour and which bags"
          icon={Plus}
          disabled={order.status === 'collected' || order.status === 'delivered'}
          onClick={() => setStep('batch')}
        />
        <TouchCard
          title="Add a batch set"
          subtitle={usableSets ? 'Several batches with their items' : 'None set up yet'}
          icon={Layers2}
          disabled={!usableSets || order.status === 'collected' || order.status === 'delivered'}
          onClick={() => setStep('set')}
        />
        <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
      </TouchGrid>
      <p className="text-lg font-medium text-white">Batches to sort</p>
      {toSort.length > 0 && <p className="-mt-2 text-sm text-accent-300">Tap a batch to count its items.</p>}
      {toSort.length > 0 ? (
        <div className="space-y-3">
          {toSort.map((batch) => (
            <BatchCard
              key={batch.id}
              to={`${inspection}/continue/${order.id}/batch/${batch.id}`}
              label={batchLabel(batch)}
              detail={[batchSummary(batch, bagsCount), (batch.itemLines ?? []).length > 0 && plural(itemCount(batch.itemLines ?? []), 'item')].filter(Boolean).join(' · ')}
              badge={<Badge tone="muted">Sorting</Badge>}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={RotateCcw} title="Every batch has been sorted" message="Add a batch if more laundry needs sorting." />
      )}
      {sorted > 0 && (
        <>
          <TouchButton icon={showSorted ? ChevronUp : ChevronDown} variant="secondary" wide onClick={() => setShowSorted(!showSorted)}>
            {showSorted ? 'Hide' : 'Show'} {sorted} sorted {sorted === 1 ? 'batch' : 'batches'}
          </TouchButton>
          {showSorted && (
            <div className="space-y-3">
              <p className="text-sm text-accent-300">Tap one to correct its count, e.g. a sock found in a duvet cover after washing.</p>
              {sortedBatches.map((batch) => (
                <BatchCard
                  key={batch.id}
                  to={`${inspection}/continue/${order.id}/batch/${batch.id}`}
                  label={batchLabel(batch)}
                  detail={sortedDetail(batch)}
                  badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
                />
              ))}
            </div>
          )}
        </>
      )}
      {itemsDiffer && (
        <div className="space-y-2">
          <p className="text-center text-sm text-accent-300">
            {plural(counted, 'item')} counted in the batches · the work order says {order.itemsCount != null ? order.itemsCount : 'nothing yet'}
          </p>
          <TouchButton icon={Hash} variant="secondary" wide disabled={updateOrder.isPending} onClick={setItems}>
            {updateOrder.isPending ? 'Saving…' : `Set the work order's items to ${counted}`}
          </TouchButton>
        </div>
      )}
      {/* Done: back to step 2, the orders to continue (James, 2026-12-06) */}
      <TouchButton to={`${inspection}/continue`} icon={Check} wide>
        Done
      </TouchButton>
    </>,
    `${inspection}/continue`,
    'Step 3 · Batches',
  );
}
