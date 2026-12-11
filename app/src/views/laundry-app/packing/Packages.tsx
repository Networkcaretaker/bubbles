import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, CircleCheck, Package, Palette, Pencil, Plus, Scissors, Tag, Trash2, TriangleAlert } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Form';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { LabelPrintPicker } from '../../../components/labels/LabelPrintPicker';
import { batchHooks } from '../../../hooks/batchHooks';
import { packageHooks } from '../../../hooks/packageHooks';
import { labelHooks } from '../../../hooks/labelHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount } from '../../../functions/batch_functions';
import { BATCH_DESIGN_FIELD, batchDesignFor, followedDesign, jobTypeDesign, labelNames, packageCount, packageLabels, usedDescriptions } from '../../../functions/package_functions';
import { defaultDesignFor } from '../../../functions/label_functions';
import type { BatchDesignKind } from '../../../functions/label_functions';
import { JOB_TYPE_OPTIONS } from '../../../functions/client_functions';
import type { Batch } from '../../../types/batch_interface';
import type { JobType } from '../../../types/client_interface';
import type { LabelDesign } from '../../../types/label_interface';
import { plural } from '../../../functions/shared_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { PackageLine } from '../../../types/package_interface';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard, SquareButton } from '../inspection/Parts';
import { BatchItemList } from '../washing/BatchItemList';
import { useCompletePacking } from '../../../hooks/useCompletePacking';

type PackageValues = Pick<PackageLine, 'description' | 'quantity' | 'stain'>;

// Laundry app → Packing queue → a batch's Packages & labels (James, 2026-12-09): the same package lines as the admin
// batch page's Packing section ("Superking Set × 2", one label per package; a stain that can't be removed is packed on
// its own with the stained label). Add, change or remove them, print the labels (all or the ones tapped), then
// Complete: the batch is Ready and it's back to the queue. The label designs are the batch's (chosen in the admin).
export default function PackingPackages() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const queuePage = `/laundry-app/${staffId}/packing/queue`;

  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const linesQuery = packageHooks.useForBatch(batchId);
  const { data: allLines = [] } = packageHooks.useList();
  const { data: designs = [] } = labelHooks.useList();
  const createLine = packageHooks.useCreate();
  const updateLine = packageHooks.useUpdate();
  const removeLine = packageHooks.useRemove();
  const { complete, busy: completing } = useCompletePacking();
  const [editing, setEditing] = useState<PackageLine | 'new' | null>(null);
  const [choosingDesign, setChoosingDesign] = useState(false);

  const packed = useMemo(() => linesQuery.data ?? [], [linesQuery.data]);
  const suggestions = useMemo(() => usedDescriptions(allLines), [allLines]);
  const labels = useMemo(
    () => (batch ? packageLabels(packed, new Map([[batch.id, batch]]), order, labelNames(client?.name, job), designs, job?.jobType) : []),
    [packed, batch, order, client?.name, job, designs],
  );

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Packages & labels" icon={Package} back={queuePage} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, 'Loading');
  if (error || !batch) return page(<ErrorState message={error?.message ?? 'Batch not found.'} onRetry={() => refetch()} />, 'Not found');

  const name = batchLabel(batch);
  const total = packageCount(packed);

  const save = async (values: PackageValues) => {
    try {
      if (editing && editing !== 'new') await updateLine.mutateAsync({ id: editing.id, changes: values });
      else await createLine.mutateAsync({ ...values, workOrderId: batch.workOrderId, batchId: batch.id, clientId: batch.clientId, clientJobId: batch.clientJobId });
    } catch {
      return; // The error message is shown automatically; keep the popup open
    }
    toast.success(editing === 'new' ? `${values.description} × ${values.quantity} added` : 'Package saved');
    setEditing(null);
  };

  const remove = async (line: PackageLine) => {
    const confirmed = await confirmDialog({ title: `Remove ${line.description} × ${line.quantity}?`, confirmLabel: 'Remove', danger: true });
    if (!confirmed) return;
    try {
      await removeLine.mutateAsync(line.id);
    } catch {
      return;
    }
    toast.success('Package removed');
  };

  const done = async () => {
    if (await complete(batch, total)) navigate(queuePage, { replace: true });
  };

  return page(
    <>
      {order && <JobHeader job={job} clientName={client?.name} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`} compact />}
      <BatchCard
        label={name}
        detail={[batchSummary(batch, order?.bagsCount), plural(itemCount(batch.itemLines ?? []), 'item'), total ? plural(total, 'package') : ''].filter(Boolean).join(' · ')}
        badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
      />
      {job?.packingStyle && <p className="text-sm text-accent-100">{`${job.name} packing style: ${job.packingStyle}`}</p>}
      <BatchItemList lines={batch.itemLines ?? []} />

      {/* The packages */}
      {linesQuery.isLoading ? (
        <LoadingState />
      ) : (
        packed.map((line) => (
          <div key={line.id} className="flex items-center gap-2 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
              {line.stain ? <TriangleAlert className="h-5 w-5" /> : <Package className="h-5 w-5" />}
            </div>
            <p className="min-w-0 flex-1 truncate text-lg text-white">
              <span className="font-medium">{line.description}</span> <span className="text-accent-300">× {line.quantity}</span>
            </p>
            {line.stain && <Badge tone="danger">Stain</Badge>}
            <SquareButton label={`Change ${line.description}`} onClick={() => setEditing(line)}>
              <Pencil className="h-5 w-5" />
            </SquareButton>
            <SquareButton label={`Remove ${line.description}`} onClick={() => remove(line)}>
              <Trash2 className="h-5 w-5" />
            </SquareButton>
          </div>
        ))
      )}
      <TouchButton icon={Plus} variant="secondary" wide onClick={() => setEditing('new')}>
        {packed.length ? 'Add another package' : 'Add a package'}
      </TouchButton>

      {/* The labels: tap to select, then print those or all */}
      {labels.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
          <p className="text-lg font-medium text-white">{`Labels · ${total}`}</p>
          <LabelPrintPicker labels={labels} />
        </div>
      )}
      {DESIGN_KINDS.some((kind) => designs.filter((design) => design.kind === kind).length > 1) && (
        <TouchButton icon={Palette} variant="secondary" wide onClick={() => setChoosingDesign(true)}>
          Change label design
        </TouchButton>
      )}

      {/* A stain found while packing, or items to rewash (James, 2026-12-09): split them off on the batch's page */}
      {batch.status === 'packing' && (
        <TouchButton icon={Scissors} variant="secondary" wide to={`/laundry-app/${staffId}/packing/batch/${batch.id}`}>
          Split batch
        </TouchButton>
      )}
      {batch.status === 'packing' && (
        <TouchButton icon={CircleCheck} wide disabled={completing} onClick={done}>
          {`Complete: ${name} is Ready`}
        </TouchButton>
      )}

      {choosingDesign && <DesignDialog batch={batch} designs={designs} jobType={job?.jobType} onClose={() => setChoosingDesign(false)} />}
      {editing && (
        <PackageDialog
          initial={editing === 'new' ? undefined : editing}
          suggestions={suggestions}
          busy={createLine.isPending || updateLine.isPending}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </>,
    `Packing · ${name}`,
  );
}

const DESIGN_KINDS: BatchDesignKind[] = ['package', 'stain'];
const DESIGN_KIND_TITLE: Record<BatchDesignKind, string> = { package: 'Package label', stain: 'Stained label' };

// The batch's label designs in a popup (James, 2026-12-09), as on the admin batch page's Packing section: for package
// and stained labels (each only when there's more than one design), tap one to use it; saved straight away. The design
// the batch would follow anyway (its Client Job type's, else the Default) is saved as "none", so it keeps following it.
function DesignDialog({ batch, designs, jobType, onClose }: { batch: Batch; designs: LabelDesign[]; jobType?: JobType; onClose: () => void }) {
  const updateBatch = batchHooks.useUpdate();
  const jobTypeName = JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const choose = async (kind: BatchDesignKind, design: LabelDesign) => {
    const followed = followedDesign(kind, jobType, designs);
    try {
      await updateBatch.mutateAsync({ id: batch.id, changes: { [BATCH_DESIGN_FIELD[kind]]: design.id === followed?.id ? null : design.id } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${DESIGN_KIND_TITLE[kind]}: ${design.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Label design"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900 to-brand-700 p-4"
      >
        <p className="text-xl font-medium text-white">Label design</p>
        {DESIGN_KINDS.map((kind) => {
          const ofKind = designs.filter((design) => design.kind === kind);
          if (ofKind.length < 2) return null;
          const current = batchDesignFor(kind, batch, designs, jobType);
          const forJobType = jobTypeDesign(kind, jobType, designs);
          const defaultDesign = defaultDesignFor(kind, designs);
          return (
            <div key={kind} className="space-y-2">
              <p className="text-sm text-accent-300">{DESIGN_KIND_TITLE[kind]}</p>
              {ofKind.map((design) => (
                <TouchCard
                  key={design.id}
                  title={design.name}
                  subtitle={design.id === forJobType?.id && jobTypeName ? `${jobTypeName} default` : design.id === defaultDesign?.id ? 'Default' : undefined}
                  icon={Tag}
                  badge={design.id === current?.id ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
                  disabled={updateBatch.isPending}
                  onClick={() => choose(kind, design)}
                />
              ))}
            </div>
          );
        })}
        <TouchButton wide onClick={onClose}>
          Done
        </TouchButton>
      </div>
    </div>
  );
}

// A package line in a popup: what it is (typed, or tapped from ones used before), how many identical packages (one
// label each), and whether it's a stain that can't be removed
function PackageDialog({ initial, suggestions, busy, onSave, onClose }: {
  initial?: PackageLine;
  suggestions: string[];
  busy: boolean;
  onSave: (values: PackageValues) => void;
  onClose: () => void;
}) {
  const [description, setDescription] = useState(initial?.description ?? '');
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1);
  const [stain, setStain] = useState(initial?.stain ?? false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const typed = description.trim().toLowerCase();
  const shown = suggestions.filter((text) => text.toLowerCase() !== typed && (!typed || text.toLowerCase().includes(typed))).slice(0, 8);
  const title = initial ? `Change ${initial.description}` : 'Add a package';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (description.trim() && quantity >= 1) onSave({ description: description.trim(), quantity, stain });
        }}
        className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900 to-brand-700 p-4"
      >
        <p className="text-xl font-medium text-white">{title}</p>
        <div className="space-y-2">
          <p className="text-sm text-accent-300">What’s in it?</p>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Superking Set" autoComplete="off" autoFocus={!initial} className="py-3 text-base" />
          {shown.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {shown.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => setDescription(text)}
                  className="rounded-full border border-accent-500 bg-brand-900/60 px-3 py-2 text-sm text-accent-50 active:scale-95"
                >
                  {text}
                </button>
              ))}
            </div>
          )}
        </div>
        <TouchCounter label="How many" hint="Identical packages: one label each" value={quantity} max={99} onChange={(value) => setQuantity(Math.max(1, value))} />
        <TouchCard
          title="Stain can’t be removed"
          subtitle="Packed on its own, with the stained label"
          icon={TriangleAlert}
          badge={stain ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
          onClick={() => setStain(!stain)}
        />
        <div className="grid grid-cols-2 gap-3">
          <TouchButton variant="secondary" onClick={onClose}>
            Cancel
          </TouchButton>
          <TouchButton type="submit" icon={Check} disabled={busy || !description.trim()}>
            {busy ? 'Saving…' : initial ? 'Save' : 'Add'}
          </TouchButton>
        </div>
      </form>
    </div>
  );
}
