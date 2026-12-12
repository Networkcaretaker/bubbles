import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, CircleAlert, Layers, Layers2, Pencil, Plus, SearchCheck, Trash2 } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { batchSetHooks, itemHooks } from '../../../hooks/catalogHooks';
import { useAddBatches } from '../../../hooks/useAddBatches';
import { batchesText } from '../../../functions/batch_set_functions';
import { setPieceCount } from '../../../functions/item_set_functions';
import { plural } from '../../../functions/shared_functions';
import type { ItemSetLine } from '../../../types/item_set_interface';
import { BatchSetSteps } from './BatchSetSteps';
import { batchSummary } from '../../../functions/batch_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import { OrderDetails } from '../booking-in/Parts';
import { BatchSteps } from './BatchSteps';
import type { BatchStepValues } from './BatchSteps';
import { BatchAdded, BatchCard, SquareButton } from './Parts';
import { IssueSteps } from '../washing/IssueSteps';

// Laundry app → Inspection → Start a new order, steps 3–4 (Feature Phase 9, James 2026-12-04), for one Received
// work order:
// 3. the batches so far, with Add batch, Add a batch set (James, 2026-12-12; BatchSetSteps: its batches with their
//    items, which bags each came from) and Report an issue (James, 2026-12-12; noted on the work order). Adding (or changing) a batch is its own steps (BatchSteps: name → colour →
//    bags), then Add another batch or Continue (back to the list). A job that keeps bags separate can make one batch
//    per bag in one tap;
// 4. check them and Create batches.
// Nothing is saved until Create batches. The batches are added in order (B1, B2…) with the admin's batch code: each
// starts at Sorting, and the first one moves the work order to Processing. Then on to the order's batches (Continue),
// to count their items.

interface DraftBatch extends BatchStepValues {
  key: number;
  lines?: ItemSetLine[]; // From a batch set: its items, counted when the batch is created
}

type Step = 'list' | 'batch' | 'added' | 'check' | 'issue' | 'set';

export default function InspectionBatches() {
  const { staffId, orderId } = useParams<{ staffId: string; orderId: string }>();
  const navigate = useNavigate();
  const inspection = `/laundry-app/${staffId}/inspection`;

  const { data: order, isLoading, error, refetch } = workOrderHooks.useOne(orderId);
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  const { data: client } = clientHooks.useOne(order?.clientId);
  const { add: addBatches } = useAddBatches();
  const { data: batchSets = [] } = batchSetHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const { data: member } = staffHooks.useOneNamed(staffId);

  const [step, setStep] = useState<Step>('list');
  const [drafts, setDrafts] = useState<DraftBatch[]>([]);
  const [editing, setEditing] = useState<DraftBatch | null>(null); // The batch being changed, or null for a new one
  const [nextKey, setNextKey] = useState(1);
  const [saving, setSaving] = useState(false);

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage title="Inspection" icon={SearchCheck} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>} back={back}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, `${inspection}/new`, 'Loading');
  if (error || !order) return page(<ErrorState message={error?.message ?? 'Work order not found.'} onRetry={() => refetch()} />, `${inspection}/new`, 'Not found');
  // Already started elsewhere (not while this page is adding its own batches, or after some were added and one failed)
  if (order.status !== 'received' && !saving && drafts.length === 0) {
    return page(
      <EmptyState icon={SearchCheck} title={`${workOrderNumber(order)} has already been started`} message="Choose another work order from the list." />,
      `${inspection}/new`,
      'Already started',
    );
  }

  const bagsCount = order.bagsCount ?? 0;
  const numberOf = (index: number) => `B${(order.lastBatchNumber ?? 0) + index + 1}`;

  const startAdding = () => {
    setEditing(null);
    setStep('batch');
  };

  const saveBatch = (values: BatchStepValues) => {
    if (editing) {
      setDrafts((current) => current.map((draft) => (draft.key === editing.key ? { ...draft, ...values } : draft)));
      setStep('list');
    } else {
      setDrafts((current) => [...current, { ...values, key: nextKey }]);
      setNextKey((key) => key + 1);
      setStep('added');
    }
  };

  const onePerBag = () => {
    setDrafts(Array.from({ length: bagsCount }, (_, index) => ({ key: nextKey + index, name: `Bag ${index + 1}/${bagsCount}`, colour: null, bagNumbers: [index + 1] })));
    setNextKey((key) => key + bagsCount);
  };

  // One at a time, so they're numbered B1, B2… in this order, with a batch set's items counted (useAddBatches). If one
  // fails, the ones already added are taken off the list, so trying again only adds the rest.
  const createAll = async () => {
    setSaving(true);
    const result = await addBatches(order.id, drafts);
    if (result.failed) {
      // The error message is shown automatically
      setDrafts((current) => current.slice(result.made.length));
      setSaving(false);
      return;
    }
    const added = result.made.length;
    toast.success(`${added} ${added === 1 ? 'batch' : 'batches'} added. ${workOrderNumber(order)} is now Processing.`);
    // On to its batches, to count each one's items (replaces this page: its batches are saved now)
    navigate(`${inspection}/continue/${order.id}`, { replace: true });
  };

  // A batch set: its batches join the list (saved with the others at Create)
  if (step === 'set') {
    return (
      <BatchSetSteps
        firstNumber={(order.lastBatchNumber ?? 0) + drafts.length + 1}
        bagsCount={bagsCount}
        sets={batchSets}
        items={items}
        finishLabel={(count) => `Add ${batchesText(count)}`}
        onSubmit={(toAdd, set) => {
          setDrafts((current) => [...current, ...toAdd.map((batch, index) => ({ ...batch, key: nextKey + index }))]);
          setNextKey((key) => key + toAdd.length);
          setStep('list');
          toast.success(`${batchesText(toAdd.length)} from ${set.name} added to the list`);
        }}
        onCancel={() => setStep('list')}
      />
    );
  }

  if (step === 'issue') {
    return (
      <IssueSteps
        order={order}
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

  if (step === 'batch') {
    const index = editing ? drafts.findIndex((draft) => draft.key === editing.key) : drafts.length;
    return (
      <BatchSteps
        number={numberOf(index)}
        bagsCount={bagsCount}
        initial={editing ?? { name: '', colour: null, bagNumbers: [] }}
        mode={editing ? 'change' : 'add'}
        onSubmit={saveBatch}
        onCancel={() => setStep('list')}
      />
    );
  }

  if (step === 'added') {
    const last = drafts[drafts.length - 1];
    return page(
      <BatchAdded title={`${numberOf(drafts.length - 1)} ${last?.name ?? ''} added`} detail={last ? batchSummary(last, bagsCount) : undefined}>
        <TouchGrid>
          <TouchCard title="Add another batch" icon={Plus} onClick={startAdding} />
          <TouchCard title="Continue" subtitle={`${drafts.length} ${drafts.length === 1 ? 'batch' : 'batches'} so far`} icon={ArrowRight} onClick={() => setStep('list')} />
        </TouchGrid>
      </BatchAdded>,
      () => setStep('list'),
      'Batch added',
    );
  }

  // "Whites · Bag 1 of 5 · 6 items" (a batch set's batch comes with its items)
  const draftDetail = (draft: DraftBatch) => [batchSummary(draft, bagsCount), draft.lines?.length ? plural(setPieceCount({ lines: draft.lines }), 'item') : ''].filter(Boolean).join(' · ');
  const usableSets = batchSets.some((set) => set.status === 'active' && set.batches.length > 0);

  const details = <OrderDetails order={order} job={job} clientName={client?.name} standing />;

  // Step 4: check and create
  if (step === 'check') {
    return page(
      <>
        {details}
        <p className="text-lg font-medium text-white">Check the batches</p>
        <div className="space-y-3">
          {drafts.map((draft, index) => (
            <BatchCard key={draft.key} label={`${numberOf(index)} ${draft.name}`} detail={draftDetail(draft)} />
          ))}
        </div>
        <p className="text-sm text-accent-300">Each batch starts at Sorting, and {workOrderNumber(order)} becomes Processing.</p>
        <TouchButton icon={Check} wide disabled={saving || drafts.length === 0} onClick={createAll}>
          {saving ? 'Adding…' : `Create ${drafts.length === 1 ? 'batch' : `${drafts.length} batches`}`}
        </TouchButton>
      </>,
      () => setStep('list'),
      'Step 4 · Check batches',
    );
  }

  // Step 3: the batches so far
  return page(
    <>
      {details}
      {/* Add a batch and Report an issue above the batches, as in Continue (James, 2026-12-12) */}
      <TouchGrid>
        <TouchCard title={drafts.length ? 'Add another batch' : 'Add a batch'} subtitle="Name, colour and which bags" icon={Plus} onClick={startAdding} />
        <TouchCard
          title="Add a batch set"
          subtitle={usableSets ? 'Several batches with their items' : 'None set up yet'}
          icon={Layers2}
          disabled={!usableSets}
          onClick={() => setStep('set')}
        />
        <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
      </TouchGrid>
      {drafts.length > 0 ? (
        <div className="space-y-3">
          {drafts.map((draft, index) => (
            <BatchCard
              key={draft.key}
              label={`${numberOf(index)} ${draft.name}`}
              detail={draftDetail(draft)}
              actions={
                <>
                  <SquareButton
                    label={`Change ${draft.name}`}
                    onClick={() => {
                      setEditing(draft);
                      setStep('batch');
                    }}
                  >
                    <Pencil className="h-5 w-5" />
                  </SquareButton>
                  <SquareButton label={`Remove ${draft.name}`} onClick={() => setDrafts((current) => current.filter((entry) => entry.key !== draft.key))}>
                    <Trash2 className="h-5 w-5" />
                  </SquareButton>
                </>
              }
            />
          ))}
        </div>
      ) : (
        <p className="text-accent-300">No batches yet. Sort the laundry and add each batch.</p>
      )}

      {job?.keepBagsSeparate && bagsCount > 0 && drafts.length === 0 && (
        <TouchButton icon={Layers} variant="secondary" wide onClick={onePerBag}>
          {job.name} keeps bags separate: one batch per bag ({bagsCount})
        </TouchButton>
      )}

      <TouchButton icon={ArrowRight} wide disabled={drafts.length === 0} onClick={() => setStep('check')}>
        Next: check batches
      </TouchButton>
    </>,
    `${inspection}/new`,
    'Step 3 · Batches',
  );
}
