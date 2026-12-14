import { Fragment, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Boxes, Scissors, CheckCheck, CircleAlert, Lock, PackageCheck, Pencil, Plus, SearchCheck, Send, Shirt, Trash2 } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { IssueSteps } from '../washing/IssueSteps';
import { itemHooks, itemSetHooks, serviceHooks } from '../../../hooks/catalogHooks';
import { BATCH_STATUS_TONES, batchCode, batchLabel, batchStatusLabel, batchSummary, fullItemCount, groupItemLines, itemCount, itemLineName, splitNote, splitSubs } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch, BatchItemLine } from '../../../types/batch_interface';
import { SplitSteps } from './SplitSteps';
import type { SplitValues } from './SplitSteps';
import { JobHeader } from '../booking-in/Parts';
import { ItemSteps } from './ItemSteps';
import type { ItemStepValues } from './ItemSteps';
import { SetSteps } from './SetSteps';
import type { ItemSet } from '../../../types/item_set_interface';
import { BatchAdded, BatchCard, QuantityDialog, SquareButton } from './Parts';
import { SendSteps } from './SendSteps';
import type { SendValues } from './SendSteps';
import { outsourcingHooks } from '../../../hooks/outsourcingHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { isOpenOutsourcing } from '../../../functions/outsourcing_functions';
import { formatDueDate, toDayString, workOrderNumber } from '../../../functions/work_order_functions';

// Laundry app → Inspection → Continue an order → a batch (Feature Phase 9, James 2026-12-04): count its items.
// The item lines so far (change / remove), Add item (ItemSteps: category → item → size → quantity → group → services), Add a set
// (SetSteps: all of an item set's items at once, 2026-12-05), and
// Confirm counted. The action cards (Add item, Add a set, Split items off, Report an issue: a note on the batch) are
// above the items (James, 2026-12-11). Each line is saved as soon as it's added, so staff can stop, do something else and come back
// later. A batch already counted (any later status) can still be corrected, e.g. a sock found in a duvet cover after
// washing: same list, no Confirm counted. After Confirm counted, and on any counted batch: Split items off
// (SplitSteps) into a sub-batch, e.g. stained items for Treatment or items for outsourcing. Confirm counted moves the batch to Counted (the next status after Sorting); once every batch of the order is
// past Sorting the order leaves the Continue list. Expected against counted is on the order page (ContinueOrder). Stains and treatment come later (James).
export default function InspectionBatchItems() {
  const { staffId, orderId, batchId } = useParams<{ staffId: string; orderId: string; batchId: string }>();
  const orderPage = `/laundry-app/${staffId}/inspection/continue/${orderId}`;
  // Opened from the Outsourcing section (James, 2026-12-14): Back goes there
  const [params] = useSearchParams();
  const fromOutsourcing = params.get('from') === 'outsourcing';
  const backTo = fromOutsourcing ? `/laundry-app/${staffId}/outsourcing` : orderPage;

  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  // A sub-batch's main batch holds the last sub-batch number used
  const { data: parent } = batchHooks.useOne(batch?.parentBatchId ?? undefined);
  const mainBatch = batch?.parentBatchId ? parent : batch;
  const { data: order } = workOrderHooks.useOne(orderId);
  const { data: orderBatches = [] } = batchHooks.useForWorkOrder(orderId); // For its sub-batches: the items split off
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  const { data: client } = clientHooks.useOne(order?.clientId);
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const addLine = batchHooks.useAddItemLine();
  const addLines = batchHooks.useAddItemLines();
  const { data: itemSets = [] } = itemSetHooks.useList();
  const updateLine = batchHooks.useUpdateItemLine();
  const removeLine = batchHooks.useRemoveItemLine();
  const updateBatch = batchHooks.useUpdate();
  const { data: member } = staffHooks.useOneNamed(staffId);

  // counted = just confirmed: split items off or done; split = SplitSteps; splitDone = the sub-batch just made
  // set = SetSteps, setAdded = a set's items just added
  // send = SendSteps (Send to vendor, for a To vendor batch: James, 2026-12-07)
  const [step, setStep] = useState<'list' | 'item' | 'added' | 'set' | 'setAdded' | 'counted' | 'split' | 'splitDone' | 'send' | 'issue'>('list');
  const outsourcing = outsourcingHooks.useForBatch(batchId);
  const { data: vendors = [] } = vendorHooks.useList();
  const createRecord = outsourcingHooks.useCreate();
  const sendRecord = outsourcingHooks.useSend();
  const [splitMade, setSplitMade] = useState<Batch | null>(null);
  const splitOff = batchHooks.useSplitOff();
  const [editing, setEditing] = useState<BatchItemLine | null>(null);
  const [quantityOf, setQuantityOf] = useState<BatchItemLine | null>(null); // The line whose quantity popup is open
  const [lastAdded, setLastAdded] = useState<ItemStepValues | null>(null);
  const [lastSet, setLastSet] = useState<{ set: ItemSet; count: number; pieces: number } | null>(null);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serviceNames = useMemo(() => new Map(services.map((service) => [service.id, service.name])), [services]);

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage title="Inspection" icon={SearchCheck} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>} back={back}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, backTo, 'Loading');
  if (error || !batch) return page(<ErrorState message={error?.message ?? 'Batch not found.'} onRetry={() => refetch()} />, backTo, 'Not found');

  const name = batchLabel(batch);
  const lines = batch.itemLines ?? [];
  const total = itemCount(lines);
  const lineName = (line: Pick<BatchItemLine, 'itemId' | 'size'>) => itemLineName(line, itemById);
  // Items split off into sub-batches (James, 2026-12-07): still listed here, read only, with the sub-batch they're in
  const subs = splitSubs(batch, orderBatches);
  const note = splitNote(batch, orderBatches);

  // Already counted (any later status): its items can still be corrected, e.g. a sock found after washing
  const counted = batch.status !== 'sorting';
  // Outsourcing (James, 2026-12-07). To vendor: its items came from its main batch (items are only added there), so
  // no Add item, Add a set or Split; it has Send to vendor, or, once set up to go later, Confirm collected / delivered.
  // At vendor: its items can't be changed from the app until it's back.
  const toVendor = batch.status === 'to-vendor';
  const atVendor = batch.status === 'at-vendor';
  const fixed = toVendor || atVendor; // No adding or splitting
  const openRecord = (outsourcing.data ?? []).find(isOpenOutsourcing);
  const vendorName = (id?: string) => vendors.find((vendor) => vendor.id === id)?.name ?? 'the vendor';
  if (batch.status === 'rejoined') {
    return page(<EmptyState icon={CheckCheck} title={`${name} has gone back into its main batch`} message="Correct the count on the main batch." />, orderPage, name);
  }

  // The quantity popup's Save: only the quantity changes (James, 2026-12-07)
  const saveQuantity = async (line: BatchItemLine, quantity: number) => {
    try {
      await updateLine.mutateAsync({ batchId: batch.id, lineId: line.id, changes: { quantity } });
    } catch {
      return; // The error message is shown automatically; the popup stays open
    }
    toast.success(`${quantity} × ${lineName(line)} saved`);
    setQuantityOf(null);
  };

  const saveLine = async (values: ItemStepValues) => {
    try {
      if (editing) await updateLine.mutateAsync({ batchId: batch.id, lineId: editing.id, changes: values });
      else await addLine.mutateAsync({ batchId: batch.id, line: values });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    if (editing) {
      toast.success(`${lineName(values)} saved`);
      setStep('list');
    } else {
      setLastAdded(values);
      setStep('added');
    }
  };

  // All of a set's items in one save
  const saveSet = async (setLines: ItemStepValues[], set: ItemSet, count: number) => {
    try {
      await addLines.mutateAsync({ batchId: batch.id, lines: setLines });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    setLastSet({ set, count, pieces: setLines.reduce((sum, line) => sum + line.quantity, 0) });
    setStep('setAdded');
  };

  const remove = async (line: BatchItemLine) => {
    const confirmed = await confirmDialog({ title: `Remove ${line.quantity} × ${lineName(line)}?`, message: `They’re taken off ${name}.`, confirmLabel: 'Remove', danger: true });
    if (!confirmed) return;
    try {
      await removeLine.mutateAsync({ batchId: batch.id, lineId: line.id });
    } catch {
      return;
    }
    toast.success(`${lineName(line)} removed`);
  };

  const confirmCounted = async () => {
    const confirmed = await confirmDialog({
      title: `${name}: counted?`,
      message: `${plural(total, 'item')} in ${plural(lines.length, 'line')}. The batch moves on to Counted.`,
      confirmLabel: 'Confirm counted',
    });
    if (!confirmed) return;
    try {
      await updateBatch.mutateAsync({ id: batch.id, changes: { status: 'counted' } });
    } catch {
      return;
    }
    toast.success(`${name} counted: ${plural(total, 'item')}`);
    setStep('counted'); // Split items off (stain treatment, outsourcing…) or done
  };

  // The next sub-batch's code: B1.1, B1.2… (a sub-batch split again still belongs to the main batch)
  const nextCode = `B${batch.number}.${(mainBatch?.lastSubNumber ?? 0) + 1}`;

  const split = async (values: SplitValues) => {
    let created;
    try {
      created = await splitOff.mutateAsync({ sourceId: batch.id, ...values });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(`${batchLabel(created)} made: ${plural(itemCount(created.itemLines ?? []), 'item')}`);
    setSplitMade(created);
    setStep('splitDone');
  };

  // Send to vendor: the outsourcing record, and straight away (Now) it's sent: the batch goes At vendor
  const sendToVendor = async ({ now, ...values }: SendValues) => {
    try {
      const record = await createRecord.mutateAsync({ ...values, batchId: batch.id });
      if (now) await sendRecord.mutateAsync({ id: record.id, sentDate: values.goingOutDate });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    toast.success(now ? `${name} sent to ${vendorName(values.vendorId)}` : `${name}: ready for ${formatDueDate(values.goingOutDate)}`);
    setStep('list');
  };

  // Gone: the vendor collected it, or we delivered it (sent today)
  const confirmGone = async () => {
    if (!openRecord) return;
    const what = openRecord.goingOut === 'we-deliver' ? 'delivered' : 'collected';
    const confirmed = await confirmDialog({
      title: `${name}: ${what}?`,
      message: `${plural(total, 'item')} went to ${vendorName(openRecord.vendorId)} today. The batch moves on to At vendor and can’t be changed until it’s back.`,
      confirmLabel: `Confirm ${what}`,
    });
    if (!confirmed) return;
    try {
      await sendRecord.mutateAsync({ id: openRecord.id, sentDate: toDayString(new Date()) });
    } catch {
      return;
    }
    toast.success(`${name} ${what}: at ${vendorName(openRecord.vendorId)}`);
  };

  if (step === 'send') {
    return <SendSteps batch={batch} order={order} clientJob={job} clientName={client?.name} busy={createRecord.isPending || sendRecord.isPending} onSubmit={sendToVendor} onCancel={() => setStep('list')} />;
  }

  if (step === 'split') {
    return <SplitSteps batch={batch} nextCode={nextCode} busy={splitOff.isPending} onSubmit={split} onCancel={() => setStep('list')} />;
  }

  // Just counted: anything to split off?
  if (step === 'counted') {
    return page(
      <BatchAdded title={`${name} counted`} detail={plural(total, 'item')}>
        <TouchGrid>
          <TouchCard title="Split items off" subtitle="Stain treatment, outsourcing, hang drying…" icon={Scissors} onClick={() => setStep('split')} />
          <TouchCard title="Done" subtitle="Back to the order’s batches" icon={ArrowRight} to={orderPage} />
        </TouchGrid>
      </BatchAdded>,
      orderPage,
      `Counted · ${name}`,
    );
  }

  // A sub-batch just made: split more, or done
  if (step === 'splitDone' && splitMade) {
    return page(
      <BatchAdded
        title={`${batchLabel(splitMade)} made`}
        detail={`${plural(itemCount(splitMade.itemLines ?? []), 'item')} · ${batchStatusLabel(splitMade.status)}. ${name} has ${plural(total, 'item')} left.`}
      >
        <TouchGrid>
          {lines.length > 0 && <TouchCard title="Split more items off" subtitle={`From ${name}`} icon={Scissors} onClick={() => setStep('split')} />}
          <TouchCard title="Done" subtitle="Back to the order’s batches" icon={ArrowRight} to={orderPage} />
        </TouchGrid>
      </BatchAdded>,
      orderPage,
      `Split · ${name}`,
    );
  }

  if (step === 'item') {
    return (
      <ItemSteps
        batchName={name}
        items={items}
        services={services}
        groups={[...new Set(lines.map((line) => line.group ?? '').filter(Boolean))]}
        initial={editing ? { itemId: editing.itemId, size: editing.size ?? null, quantity: editing.quantity, group: editing.group ?? '', description: editing.description ?? '', serviceIds: editing.serviceIds, loadServiceIds: editing.loadServiceIds } : null}
        busy={addLine.isPending || updateLine.isPending}
        onSubmit={saveLine}
        onCancel={() => setStep('list')}
      />
    );
  }

  // Report an issue with the batch (James, 2026-12-11), as on the Washing, Drying, Ironing and Packing batch pages:
  // noted on the batch
  if (step === 'issue') {
    return (
      <IssueSteps
        batch={batch}
        section="Inspection"
        reportedBy={member?.name ?? 'staff'}
        onDone={() => {
          setStep('list');
          toast.success(`Issue noted on ${name}`);
        }}
        onCancel={() => setStep('list')}
      />
    );
  }

  if (step === 'set') {
    return <SetSteps batchName={name} sets={itemSets} items={items} busy={addLines.isPending} onSubmit={saveSet} onCancel={() => setStep('list')} />;
  }

  // After adding an item or a set: add more, or see the list
  const addMore = (
    <TouchGrid>
      <TouchCard
        title="Add another item"
        icon={Plus}
        onClick={() => {
          setEditing(null);
          setStep('item');
        }}
      />
      <TouchCard title="Add a set" subtitle="All of a set’s items at once" icon={Boxes} onClick={() => setStep('set')} />
      <TouchCard title="Continue" subtitle="See the batch’s items" icon={ArrowRight} onClick={() => setStep('list')} />
    </TouchGrid>
  );

  if (step === 'added' && lastAdded) {
    return page(
      <BatchAdded title={`${lastAdded.quantity} × ${lineName(lastAdded)} added`} detail={`${name}: ${plural(total, 'item')} so far`}>
        {addMore}
      </BatchAdded>,
      () => setStep('list'),
      'Item added',
    );
  }

  if (step === 'setAdded' && lastSet) {
    return page(
      <BatchAdded
        title={`${lastSet.count > 1 ? `${lastSet.count} × ` : ''}${lastSet.set.name} added`}
        detail={`${plural(lastSet.pieces, 'item')} added. ${name}: ${plural(total, 'item')} so far`}
      >
        {addMore}
      </BatchAdded>,
      () => setStep('list'),
      'Set added',
    );
  }

  return page(
    <>
      {order && <JobHeader job={job} clientName={client?.name} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`} compact />}
      <BatchCard
        label={name}
        detail={(batch.parentBatchId
          ? [note, batchSummary(batch, order?.bagsCount), plural(total, 'item')]
          : [batchSummary(batch, order?.bagsCount), plural(fullItemCount(batch, orderBatches), 'item'), note]
        )
          .filter(Boolean)
          .join(' · ')}
        badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
      />
      {atVendor ? (
        <p className="flex items-center gap-2 rounded-2xl border border-warning-500/50 bg-warning-500/10 p-3 text-sm text-warning-200">
          <Lock className="h-4 w-4 shrink-0" />
          {openRecord
            ? `At ${vendorName(openRecord.vendorId)}${openRecord.sentDate ? ` since ${formatDueDate(openRecord.sentDate)}` : ''}${openRecord.expectedBackDate ? `, expected back ${formatDueDate(openRecord.expectedBackDate)}` : ''}. `
            : 'With the vendor. '}
          Its items can’t be changed until it’s back.
        </p>
      ) : toVendor && openRecord ? (
        <p className="rounded-2xl border border-warning-500/50 bg-warning-500/10 p-3 text-sm text-warning-200">
          Going to {vendorName(openRecord.vendorId)}: {openRecord.goingOut === 'we-deliver' ? 'we deliver it' : 'they collect it'}
          {openRecord.goingOutDate ? ` ${openRecord.goingOutDate === toDayString(new Date()) ? 'today' : formatDueDate(openRecord.goingOutDate)}` : ''}. Confirm when it’s gone.
        </p>
      ) : (
        counted && (
          <p className="rounded-2xl border border-warning-500/50 bg-warning-500/10 p-3 text-sm text-warning-200">
            {name} has already been counted ({batchStatusLabel(batch.status)}). Changes here correct its count.
          </p>
        )
      )}

      {/* Add item, Add a set, Split items off, Send to vendor and Report an issue, above the items (James, 2026-12-11) */}
      <TouchGrid>
        {!fixed && (
          <>
            <TouchCard
              title={`Add ${lines.length ? 'another' : 'an'} item`}
              subtitle="Category, item, size, how many"
              icon={Plus}
              onClick={() => {
                setEditing(null);
                setStep('item');
              }}
            />
            <TouchCard title="Add a set" subtitle="All of a set’s items at once" icon={Boxes} onClick={() => setStep('set')} />
          </>
        )}
        {counted && lines.length > 0 && !fixed && (
          <TouchCard title="Split items off" subtitle="Items for stain treatment, a vendor, hang drying…" icon={Scissors} onClick={() => setStep('split')} />
        )}
        {/* A To vendor batch not sent yet: Send to vendor, before Report an issue (James, 2026-12-11) */}
        {toVendor && !openRecord && (
          <TouchCard
            title="Send to vendor"
            subtitle="Vendor, services, when, labels"
            icon={Send}
            disabled={lines.length === 0 || outsourcing.isLoading}
            onClick={() => setStep('send')}
          />
        )}
        <TouchCard title="Report an issue" subtitle="Stained, damaged, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
      </TouchGrid>

      <p className="text-lg font-medium text-white">Items</p>
      {lines.length ? (
        <div className="space-y-3">
          {/* Under their group (e.g. a set's name, or the room), lines with no group first */}
          {groupItemLines(lines).map(({ group, lines: groupLines }) => (
            <Fragment key={group || '(none)'}>
              {group && <p className="pt-1 text-sm font-bold uppercase tracking-wide text-accent-300">{group}</p>}
              {groupLines.map((line) => {
                const lineServices = [...(line.loadServiceIds ?? []), ...line.serviceIds].map((id) => serviceNames.get(id)).filter(Boolean);
                return (
                  <div key={line.id} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
                    {/* Tap the number to change just the quantity, in a popup (James, 2026-12-07); not while At vendor */}
                    {atVendor ? (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-lg font-bold text-white">{line.quantity}</div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Change how many: ${lineName(line)}`}
                        title="Change how many"
                        onClick={() => setQuantityOf(line)}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-accent-300 bg-accent-600 text-lg font-bold text-white transition hover:bg-accent-500 active:scale-95"
                      >
                        {line.quantity}
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-medium text-white">{lineName(line)}</p>
                      {line.description && <p className="break-words text-sm text-accent-50">{line.description}</p>}
                      {lineServices.length > 0 && <p className="truncate text-sm text-accent-300">{lineServices.join(' · ')}</p>}
                    </div>
                    {!atVendor && (
                      <>
                        <SquareButton
                          label={`Change ${lineName(line)}`}
                          onClick={() => {
                            setEditing(line);
                            setStep('item');
                          }}
                        >
                          <Pencil className="h-5 w-5" />
                        </SquareButton>
                        <SquareButton label={`Remove ${lineName(line)}`} onClick={() => remove(line)}>
                          <Trash2 className="h-5 w-5" />
                        </SquareButton>
                      </>
                    )}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      ) : subs.length === 0 ? (
        <EmptyState icon={Shirt} title="No items yet" message="Add each item as you count it. They’re saved as you go." />
      ) : null}
      {subs.map((sub) => (
        <div key={sub.id} className="space-y-3">
          <p className="text-sm text-accent-300">
            Split off to {batchLabel(sub)} ({batchStatusLabel(sub.status)}). Change them there: tap one to open it.
          </p>
          {(sub.itemLines ?? []).map((line) => (
            <Link
              key={line.id}
              to={`${orderPage}/batch/${sub.id}`}
              className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-dashed border-accent-500/60 bg-brand-900/40 p-4 opacity-80 transition hover:opacity-100"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-accent-100">{line.quantity}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-medium text-white">{lineName(line)}</p>
                {line.description && <p className="break-words text-sm text-accent-50">{line.description}</p>}
                <p className="truncate text-sm text-accent-300">In {batchCode(sub)}</p>
              </div>
              <Badge tone={BATCH_STATUS_TONES[sub.status]}>{batchCode(sub)}</Badge>
            </Link>
          ))}
        </div>
      ))}
      {quantityOf && (
        <QuantityDialog
          title={`${lineName(quantityOf)}: how many?`}
          initial={quantityOf.quantity}
          busy={updateLine.isPending}
          onSave={(quantity) => saveQuantity(quantityOf, quantity)}
          onClose={() => setQuantityOf(null)}
        />
      )}

      {/* Sent to vendor: confirm when it's gone */}
      {toVendor && openRecord?.status === 'to-send' && (
        <TouchButton icon={PackageCheck} wide disabled={sendRecord.isPending} onClick={confirmGone}>
          {openRecord.goingOut === 'we-deliver' ? 'Confirm delivered' : 'Confirm collected'}
        </TouchButton>
      )}
      {counted ? (
        <>
          <TouchButton icon={ArrowRight} wide variant={toVendor && openRecord?.status === 'to-send' ? 'secondary' : 'primary'} to={backTo}>
            {fromOutsourcing ? 'Back to Outsourcing' : 'Done'}
          </TouchButton>
        </>
      ) : (
        <>
          <TouchButton icon={CheckCheck} wide disabled={lines.length === 0 || updateBatch.isPending} onClick={confirmCounted}>
            Confirm counted
          </TouchButton>
          <p className="text-center text-sm text-accent-300">Items are saved as you add them: you can stop and come back later.</p>
        </>
      )}
    </>,
    backTo,
    `Count items · ${name}`,
  );
}
