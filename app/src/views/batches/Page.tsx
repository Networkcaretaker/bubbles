import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, ClipboardList, Layers, Pencil, Plus, Shirt, Sparkles, Split, Trash2, Undo2, X } from 'lucide-react';
import { WaitingBadge } from './WaitingBadge';
import PackingSection from './PackingSection';
import OutsourcingSection from '../outsourcing/OutsourcingSection';
import { Button } from '../../components/ui/Button';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { MenuButton } from '../../components/ui/MenuButton';
import { Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import type { Batch, BatchStatus } from '../../types/batch_interface';
import { formatIcon, plural } from '../../functions/shared_functions';
import {
  BATCH_STATUS_OPTIONS,
  BATCH_STATUS_TONES,
  batchCategories,
  canSendForTreatment,
  formatWaiting,
  waitingFor,
  batchCode,
  batchColourLabel,
  batchLabel,
  isSubBatch,
  subBatchReasonLabel,
  batchStatusLabel,
  chargeByOf,
  formatBatchSize,
  formatBags,
  formatCategories,
  groupItemLines,
  groupNames,
  itemCount,
  itemLineLabel,
  itemLineName,
  nextBatchStatus,
  driedStatus,
  returnBlocked,
} from '../../functions/batch_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { batchHooks } from '../../hooks/batchHooks';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { isWithVendor } from '../../functions/outsourcing_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { quoteHooks } from '../../hooks/quoteHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { itemHooks, itemSetHooks, serviceHooks } from '../../hooks/catalogHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { StandingInstructionsView } from '../client-jobs/StandingInstructions';
import { AddSetForm, BatchDetailsForm, BatchStatusForm, ItemLineForm, MoveItemsForm, SizeForm } from './Form';
import { ChargingSummary } from './ChargingSummary';
import { ChargesSection } from './ChargesSection';
import type { ItemLineValues, MoveItemsValues } from './Form';
import HistorySection from '../process-steps/HistorySection';
import { TimingWarnings } from '../work-orders/TimingWarnings';

type EditingSection = 'status' | 'details' | 'size';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const batchQuery = batchHooks.useOne(id);
  const batch = batchQuery.data;
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const quotes = quoteHooks.useApplying(order);
  const { data: clientJob } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const updateBatch = batchHooks.useUpdate();
  const removeBatch = batchHooks.useRemove();
  const addLine = batchHooks.useAddItemLine();
  const addLines = batchHooks.useAddItemLines();
  const { data: itemSets = [] } = itemSetHooks.useList();
  const updateLine = batchHooks.useUpdateItemLine();
  const removeLine = batchHooks.useRemoveItemLine();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();
  // 'new' = adding one item line, 'set' = adding an item set's lines, or the id of the line being edited
  const [lineEditing, setLineEditing] = useState<string | 'new' | 'set' | null>(null);
  // Moving items: split off (from the Sub-batches section, or 'treat' = the stains shortcut), or return
  const [moving, setMoving] = useState<'split' | 'treat' | 'return' | null>(null);
  const { data: orderBatches = [] } = batchHooks.useForWorkOrder(batch?.workOrderId);
  const splitOff = batchHooks.useSplitOff();
  const returnItems = batchHooks.useReturnItems();
  const outsourcing = outsourcingHooks.useForBatch(id);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);

  // Back to the work order when we know it
  const backTo = batch ? `/work-orders/${batch.workOrderId}` : '/batches';
  const backButton = <IconButton icon={ArrowLeft} label="Back to the work order" onClick={() => navigate(backTo)} />;

  if (batchQuery.isLoading) {
    return (
      <BasePage title="Batch" icon={Layers} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (batchQuery.error || !batch) {
    return (
      <BasePage title="Batch" icon={Layers} actions={backButton}>
        <ErrorState message={batchQuery.error?.message ?? 'Batch not found.'} onRetry={() => batchQuery.refetch()} />
      </BasePage>
    );
  }

  const name = workOrderName(clientJob, client?.name);

  const save = async (changes: Partial<Omit<Batch, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateBatch.mutateAsync({ id: batch.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  // A sub-batch marked Ready offers to send its items back to the main batch (No: e.g. stains that couldn't be
  // removed, packed separately)
  const saveStatus = async (status: BatchStatus) => {
    await save({ status }, `${batchLabel(batch)}: ${batchStatusLabel(status)}`);
    if (status !== 'ready' || !isSubBatch(batch) || (batch.itemLines ?? []).length === 0) return;
    const main = orderBatches.find((b) => b.id === batch.parentBatchId);
    if (main && returnBlocked({ ...batch, status }, main)) return; // It can't go back yet (or at all): it stays apart
    const back = await confirmDialog({
      title: `Return its items to ${main ? batchLabel(main) : 'the main batch'} now?`,
      message: `${plural(itemCount(batch.itemLines ?? []), 'item')} go back into the main batch, and ${batchLabel(batch)} is kept as history (Rejoined). Choose No to keep them apart, e.g. a stain that couldn't be removed and is packed separately.`,
      confirmLabel: 'Yes, return them',
      cancelLabel: 'No, keep them apart',
    });
    if (!back) return;
    try {
      await returnItems.mutateAsync({ subId: batch.id, moves: (batch.itemLines ?? []).map((line) => ({ lineId: line.id, quantity: line.quantity })) });
    } catch {
      return;
    }
    toast.success(main ? `Items returned to ${batchLabel(main)}` : 'Items returned');
  };
  const currentIndex = BATCH_STATUS_OPTIONS.findIndex((option) => option.value === batch.status);
  const next = nextBatchStatus(batch.status);

  const saveLine = async (line: ItemLineValues) => {
    try {
      if (lineEditing === 'new') await addLine.mutateAsync({ batchId: batch.id, line });
      else if (lineEditing) await updateLine.mutateAsync({ batchId: batch.id, lineId: lineEditing, changes: line });
    } catch {
      return;
    }
    toast.success(lineEditing === 'new' ? 'Item line added' : 'Item line saved');
    setLineEditing(null);
  };

  // All of an item set's lines in one save
  const saveSetLines = async (setLines: ItemLineValues[]) => {
    try {
      await addLines.mutateAsync({ batchId: batch.id, lines: setLines });
    } catch {
      return;
    }
    toast.success(`${plural(setLines.length, 'item line')} added`);
    setLineEditing(null);
  };

  const handleRemoveLine = async (lineId: string, lineName: string) => {
    const confirmed = await confirmDialog({ title: `Remove ${lineName}?`, message: 'The line is taken off this batch.', confirmLabel: 'Remove', danger: true });
    if (!confirmed) return;
    try {
      await removeLine.mutateAsync({ batchId: batch.id, lineId });
    } catch {
      return;
    }
    toast.success(`${lineName} removed`);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${batchLabel(batch)}?`,
      message: 'Its item lines and notes are deleted too. This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeBatch.mutateAsync(batch.id);
    } catch {
      return;
    }
    toast.success(`${batchLabel(batch)} deleted`);
    navigate(backTo);
  };

  // Sub-batches: the main batch, its sub-batches, and where this one was split from
  const isSub = isSubBatch(batch);
  const mainBatch = isSub ? orderBatches.find((b) => b.id === batch.parentBatchId) : batch;
  const subBatches = orderBatches.filter((b) => b.parentBatchId === (mainBatch?.id ?? batch.id));
  const splitFrom = batch.splitFromId ? orderBatches.find((b) => b.id === batch.splitFromId) : undefined;
  const awayCount = isSub ? 0 : subBatches.reduce((total, sub) => total + itemCount(sub.itemLines ?? []), 0);
  const waitingText = isSub ? '' : formatWaiting(waitingFor(batch, orderBatches));
  const rejoined = batch.status === 'rejoined';
  // At the vendor (James, 2026-12-14): its items and status only change through Back from vendor. (A batch put At vendor
  // by hand has no record, so it isn't held.)
  const withVendor = (outsourcing.data ?? []).some(isWithVendor) && batch.status === 'at-vendor';
  const goingOut = withVendor || (outsourcing.data ?? []).some((record) => record.status === 'to-send');
  const returnWait = isSub && mainBatch && !rejoined ? returnBlocked(batch, mainBatch) : '';

  const handleMove = async ({ reason, name: subName, moves }: MoveItemsValues) => {
    try {
      if (moving === 'split' || moving === 'treat') {
        const created = await splitOff.mutateAsync({ sourceId: batch.id, moves, reason, name: subName });
        toast.success(`${batchLabel(created)} made`);
        // Split at Ready to iron: whichever part has no ironing left goes on to Dried, for Packing (James, 2026-12-11,
        // as in the Laundry app's Ironing)
        const { data: source } = await batchQuery.refetch();
        for (const part of [created, source]) {
          if (part?.status === 'ready-to-iron' && driedStatus(part, serviceById) === 'dried') {
            try {
              await updateBatch.mutateAsync({ id: part.id, changes: { status: 'dried' } });
              toast.success(`${batchLabel(part)} has no ironing: moved to Dried, for Packing`);
            } catch {
              // The error message is shown automatically
            }
          }
        }
        setMoving(null);
        navigate(`/batches/${created.id}`);
        return;
      }
      await returnItems.mutateAsync({ subId: batch.id, moves });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(mainBatch ? `Items returned to ${batchLabel(mainBatch)}` : 'Items returned');
    setMoving(null);
  };

  const lines = batch.itemLines ?? [];
  const count = itemCount(lines);
  const categories = formatCategories(batchCategories(lines, itemById));
  const size = formatBatchSize(batch);
  const editingLine = lineEditing && lineEditing !== 'new' ? lines.find((line) => line.id === lineEditing) : undefined;

  return (
    <BasePage
      title={batchLabel(batch)}
      icon={Layers}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete batch" onClick={handleDelete} disabled={removeBatch.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{batchLabel(batch)}</p>
            <Link to={`/work-orders/${batch.workOrderId}`} className="flex items-center gap-1 truncate text-xs font-medium text-accent-300 hover:text-white">
              <ClipboardList className="h-3 w-3 shrink-0" />
              {clientJob ? `${formatIcon(clientJob.jobType)} ` : ''}
              {name} · {order ? workOrderNumber(order) : 'Work order'}
            </Link>
            <p className="pt-1 text-xs text-accent-100">
              {[plural(count, 'item'), size, categories].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>
        </div>
        {/* Items away in sub-batches: why it's on the shelf */}
        {waitingText && (
          <div className="pt-2">
            <WaitingBadge text={waitingText} />
          </div>
        )}
        {/* Second inspection: stains found while drying, ironing or packing */}
        {canSendForTreatment(batch) && moving === null && (
          <div className="pt-2">
            <Button variant="secondary" onClick={() => setMoving('treat')}>
              <Sparkles className="h-4 w-4" /> Found stains? Send items for treatment
            </Button>
          </div>
        )}
      </Panel>

      {moving === 'treat' && (
        <Section title="Send items for treatment">
          <p className="text-xs text-muted-300">
            The items go into a sub-batch that starts at Treatment, then goes back through washing, drying and ironing, and returns
            here. The rest of {batchLabel(batch)} waits for them.
          </p>
          <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <MoveItemsForm mode="split" lines={lines} items={itemById} onSubmit={handleMove} onCancel={() => setMoving(null)} submitting={splitOff.isPending} />
          </div>
        </Section>
      )}

      {/* A sub-batch: where it belongs and moving its items on */}
      {isSub && (
        <Section title="Sub-batch">
          <p>
            <span className="text-muted-300">Reason:</span> {batch.reason ? subBatchReasonLabel(batch.reason) : <NotSet />}
          </p>
          <p>
            <span className="text-muted-300">Main batch:</span>{' '}
            {mainBatch ? (
              <Link to={`/batches/${mainBatch.id}`} className="font-bold hover:text-accent-300">
                {batchLabel(mainBatch)}
              </Link>
            ) : (
              <NotSet>Deleted</NotSet>
            )}
          </p>
          {batch.splitFromId && (
            <p>
              <span className="text-muted-300">Split from:</span>{' '}
              {splitFrom ? (
                <Link to={`/batches/${splitFrom.id}`} className="font-bold hover:text-accent-300">
                  {batchLabel(splitFrom)}
                </Link>
              ) : (
                <NotSet>Deleted</NotSet>
              )}
            </p>
          )}
          {rejoined && <p className="text-muted-300">All its items are back in the main batch. Kept as history.</p>}
          {!rejoined && goingOut && (
            <p className="text-muted-300">{withVendor ? 'It’s at the vendor: use Back from vendor, under Outsourcing, when it comes back.' : 'It’s set to go to a vendor: cancel that first, under Outsourcing, to move its items.'}</p>
          )}
          {!goingOut && returnWait && lines.length > 0 && <p className="text-warning-300">{returnWait}</p>}
          {!rejoined && !goingOut && moving === null && lines.length > 0 && (
            <div className="grid gap-2 pt-1 sm:grid-cols-2">
              <Button onClick={() => setMoving('return')} disabled={Boolean(returnWait)}>
                <Undo2 className="h-4 w-4" /> Return items{mainBatch ? ` to ${batchCode(mainBatch)}` : ''}
              </Button>
              <Button variant="secondary" onClick={() => setMoving('split')}>
                <Split className="h-4 w-4" /> Split off items
              </Button>
            </div>
          )}
          {(moving === 'split' || moving === 'return') && (
            <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
              <MoveItemsForm
                mode={moving}
                lines={lines}
                items={itemById}
                returnTo={mainBatch ? batchCode(mainBatch) : undefined}
                onSubmit={handleMove}
                onCancel={() => setMoving(null)}
                submitting={splitOff.isPending || returnItems.isPending}
              />
            </div>
          )}
        </Section>
      )}

      {/* A main batch: its sub-batches, and splitting items off */}
      {!isSub && (
        <Section
          title={`Sub-batches${subBatches.length ? ` (${subBatches.length})` : ''}`}
          actions={
            lines.length > 0 &&
            !goingOut && (
              <IconButton
                icon={moving === 'split' ? X : Split}
                label={moving === 'split' ? 'Cancel' : 'Split items off into a sub-batch'}
                active={moving === 'split'}
                onClick={() => setMoving(moving === 'split' ? null : 'split')}
              />
            )
          }
        >
          {moving === 'split' && (
            <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
              <MoveItemsForm mode="split" lines={lines} items={itemById} onSubmit={handleMove} onCancel={() => setMoving(null)} submitting={splitOff.isPending} />
            </div>
          )}
          {subBatches.length === 0 && moving !== 'split' && (
            <p className="text-muted-300">None. Split items off for stain treatment, hang drying or outsourcing; they come back here after.</p>
          )}
          {subBatches.map((sub) => (
            <Link
              key={sub.id}
              to={`/batches/${sub.id}`}
              className={`flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3 hover:text-accent-300 ${sub.status === 'rejoined' ? 'opacity-60' : ''}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{batchLabel(sub)}</span>
                <span className="block truncate text-xs text-muted-300">
                  {[sub.reason ? subBatchReasonLabel(sub.reason) : '', plural(itemCount(sub.itemLines ?? []), 'item')].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Badge tone={BATCH_STATUS_TONES[sub.status]}>{batchStatusLabel(sub.status)}</Badge>
            </Link>
          ))}
        </Section>
      )}

      {/* Hang-dry or outsourced items close to the work order's due day */}
      {order && <TimingWarnings order={order} batches={orderBatches} />}

      {/* What everyone works to for this job */}
      {clientJob && (
        <Section title={`Standing instructions: ${clientJob.name}`}>
          <StandingInstructionsView job={clientJob} />
        </Section>
      )}

      {/* Status */}
      <Section title="Status" actions={rejoined || withVendor ? undefined : editButton('status', 'Change status')}>
        {editing === 'status' ? (
          <BatchStatusForm initial={batch.status} onSubmit={saveStatus} onCancel={() => setEditing(null)} submitting={updateBatch.isPending} />
        ) : (
          <>
            <div className="flex gap-1">
              {BATCH_STATUS_OPTIONS.map((option, index) => (
                <div key={option.value} title={option.label} className={`h-2 flex-1 rounded-full ${index <= currentIndex ? 'bg-accent-400' : 'bg-brand-800/70'}`} />
              ))}
            </div>
            <p>
              <span className="text-muted-300">Now:</span> <span className="font-bold">{batchStatusLabel(batch.status)}</span>
            </p>
            {withVendor && <p className="text-muted-300">It moves on with Back from vendor, under Outsourcing.</p>}
            {next && !withVendor && (
              <button
                type="button"
                onClick={() => saveStatus(next)}
                disabled={updateBatch.isPending}
                className="mt-1 w-full rounded-md border border-accent-500 bg-gradient-to-t from-accent-700 to-accent-500 px-4 py-2 text-sm font-medium text-accent-50 hover:from-accent-600 hover:to-accent-400 disabled:opacity-50"
              >
                Mark as {batchStatusLabel(next)}
              </button>
            )}
          </>
        )}
      </Section>

      {/* Wash, dry, iron… steps, and starting the next one */}
      <HistorySection batch={batch} />

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <BatchDetailsForm
            initial={{ name: batch.name, bagNumbers: batch.bagNumbers ?? [], colour: batch.colour ?? null, tag: batch.tag ?? '' }}
            bagsCount={order?.bagsCount}
            bagName={name}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateBatch.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Name:</span> {batch.name}
            </p>
            <p>
              <span className="text-muted-300">Colour:</span> {batch.colour ? batchColourLabel(batch.colour) : <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Bags:</span>{' '}
              {batch.bagNumbers?.length ? `${name} ${formatBags(batch.bagNumbers, order?.bagsCount)}` : <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Net / tag:</span> {batch.tag || <NotSet />}
            </p>
          </>
        )}
      </Section>

      {/* Size and how it's charged (Phase 8b: the services come from the item lines) */}
      <Section title="Size and charging" actions={editButton('size', 'Edit size and charging')}>
        {editing === 'size' ? (
          <SizeForm
            initial={{ loads: batch.loads ?? null, weightKg: batch.weightKg ?? null, chargeBy: chargeByOf(batch), extraServices: batch.extraServices ?? [] }}
            services={services}
            onSubmit={(values) => save(values, 'Size and charging saved')}
            onCancel={() => setEditing(null)}
            submitting={updateBatch.isPending}
          />
        ) : (
          <ChargingSummary batch={batch} serviceById={serviceById} size={size} />
        )}
      </Section>

      {/* Item lines, grouped by room */}
      <Section
        title={`Items${count ? ` (${count})` : ''}`}
        actions={
          rejoined || withVendor ? undefined : lineEditing === 'new' || lineEditing === 'set' ? (
            <IconButton icon={X} label="Cancel" active onClick={() => setLineEditing(null)} />
          ) : (
            <MenuButton
              icon={Plus}
              label="Add items"
              menuLabel="Add"
              options={[
                { key: 'item', label: 'Add item', icon: Shirt, onSelect: () => setLineEditing('new') },
                { key: 'set', label: 'Add set', icon: Boxes, onSelect: () => setLineEditing('set') },
              ]}
            />
          )
        }
      >
        {lineEditing === 'set' && (
          <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <AddSetForm
              sets={itemSets}
              items={items}
              groups={groupNames(lines)}
              onSubmit={saveSetLines}
              onCancel={() => setLineEditing(null)}
              submitting={addLines.isPending}
            />
          </div>
        )}
        {(lineEditing === 'new' || editingLine) && (
          <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <ItemLineForm
              key={lineEditing}
              initial={
                editingLine
                  ? {
                      itemId: editingLine.itemId,
                      size: editingLine.size ?? null,
                      quantity: editingLine.quantity,
                      group: editingLine.group ?? '',
                      description: editingLine.description ?? '',
                      serviceIds: editingLine.serviceIds ?? [],
                      loadServiceIds: editingLine.loadServiceIds ?? [],
                    }
                  : null
              }
              items={items}
              services={services}
              groups={groupNames(lines)}
              onSubmit={saveLine}
              onCancel={() => setLineEditing(null)}
              submitLabel={lineEditing === 'new' ? 'Add line' : 'Save line'}
              submitting={addLine.isPending || updateLine.isPending}
            />
          </div>
        )}

        {lines.length === 0 && lineEditing !== 'new' && lineEditing !== 'set' && (
          <p className="text-muted-300">{rejoined ? 'None: all returned to the main batch.' : 'No items counted yet. Use + to add a line.'}</p>
        )}
        {/* What went back to the main batch, kept as history (James, 2026-12-14) */}
        {(batch.returnedLines ?? []).length > 0 && (
          <p className="text-accent-100">
            <span className="text-muted-300">Returned{mainBatch ? ` to ${batchCode(mainBatch)}` : ''}:</span>{' '}
            {(batch.returnedLines ?? []).map((line) => `${line.quantity} × ${itemLineLabel(line, itemById)}`).join(', ')}
          </p>
        )}
        {awayCount > 0 && <p className="text-warning-300">+ {plural(awayCount, 'item')} away in sub-batches</p>}

        {groupItemLines(lines).map(({ group, lines: groupLines }) => (
          <div key={group || '(none)'} className="space-y-1">
            {group && (
              <p className="pt-1 text-xs font-bold uppercase tracking-wide text-accent-300">
                {group} <span className="font-normal normal-case text-muted-300">({plural(itemCount(groupLines), 'item')})</span>
              </p>
            )}
            {groupLines.map((line) => {
              const lineName = itemLineName(line, itemById);
              return (
                <div key={line.id} className="flex items-center gap-2 border-l-2 border-accent-400 pl-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <span className="font-bold">{lineName}</span> <span className="text-accent-300">× {line.quantity}</span>
                    </p>
                    {line.description && <p className="break-words text-xs text-accent-100">{line.description}</p>}
                    {(line.loadServiceIds?.length ?? 0) + (line.serviceIds?.length ?? 0) > 0 && (
                      <p className="truncate text-xs text-muted-300">
                        {[
                          ...(line.loadServiceIds ?? []).map((sid) => `${serviceById.get(sid)?.name ?? 'Deleted service'}${chargeByOf(batch) === 'item' ? '' : ' (in the load)'}`),
                          ...(line.serviceIds ?? []).map((sid) => serviceById.get(sid)?.name ?? 'Deleted service'),
                        ].join(' → ')}
                      </p>
                    )}
                  </div>
                  <IconButton icon={Pencil} label={`Edit ${lineName}`} onClick={() => setLineEditing(line.id)} />
                  {!withVendor && <IconButton icon={Trash2} label={`Remove ${lineName}`} onClick={() => handleRemoveLine(line.id, lineName)} disabled={removeLine.isPending} />}
                </div>
              );
            })}
          </div>
        ))}
      </Section>

      {/* Price preview from the catalogue (Phase 8c) */}
      <ChargesSection batch={batch} itemById={itemById} serviceById={serviceById} quotes={quotes} />

      {/* Sent to a vendor and back (only shown when it applies; also once Rejoined, as its history) */}
      <OutsourcingSection batch={batch} orderBatches={orderBatches} order={order} clientJob={clientJob} clientName={client?.name} />

      {/* How it goes back: package lines and their labels */}
      {batch.status !== 'rejoined' && <PackingSection batch={batch} order={order} clientJob={clientJob} clientName={client?.name} />}

      <NotesSection collection="batches" record={batch} placeholder="e.g. Two pillow cases have small tears" />

      <RecordSection timestamp={batch.timestamp} createdBy={batch.createdBy} updatedBy={batch.updatedBy} />
    </BasePage>
  );
}
