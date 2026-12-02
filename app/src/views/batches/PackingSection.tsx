import { useId, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import type { PackageLine } from '../../types/package_interface';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { CheckChip, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { ErrorState, Spinner } from '../../components/ui/States';
import { LabelPrintPicker } from '../../components/labels/LabelPrintPicker';
import { plural, toPositiveWholeNumber } from '../../functions/shared_functions';
import { BATCH_DESIGN_FIELD, batchDesignFor, followedDesign, jobTypeDesign, labelNames, packageCount, packageLabels, usedDescriptions } from '../../functions/package_functions';
import { defaultDesignFor } from '../../functions/label_functions';
import type { BatchDesignKind } from '../../functions/label_functions';
import type { LabelDesign } from '../../types/label_interface';
import type { JobType } from '../../types/client_interface';
import { JOB_TYPE_OPTIONS } from '../../functions/client_functions';
import { packageHooks } from '../../hooks/packageHooks';
import { labelHooks } from '../../hooks/labelHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

interface PackingSectionProps {
  batch: Batch;
  order?: WorkOrder;
  clientJob?: ClientJob;
  clientName?: string;
}

// How the batch goes back: package lines ("Superking Set × 2") and the labels they print. Packing happens batch by
// batch as each one is finished; the Client Job's packing style says how. The batch can use any of the package label
// designs, and any of the stained label designs (saved on the batch; else its Client Job type's design; else the
// Default), and its labels print from here: all, or the ones selected.
export default function PackingSection({ batch, order, clientJob, clientName }: PackingSectionProps) {
  const lines = packageHooks.useForBatch(batch.id);
  const { data: allLines = [] } = packageHooks.useList();
  const { data: designs = [] } = labelHooks.useList();
  const createLine = packageHooks.useCreate();
  const updateLine = packageHooks.useUpdate();
  const removeLine = packageHooks.useRemove();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [showLabels, setShowLabels] = useState(false);

  const linesData = lines.data;
  const packed = useMemo(() => linesData ?? [], [linesData]);
  const suggestions = useMemo(() => usedDescriptions(allLines), [allLines]);
  const labels = useMemo(
    () => packageLabels(packed, new Map([[batch.id, batch]]), order, labelNames(clientName, clientJob), designs, clientJob?.jobType),
    [packed, batch, order, clientName, clientJob, designs],
  );
  const total = packageCount(packed);

  const editingLine = editing && editing !== 'new' ? packed.find((line) => line.id === editing) : undefined;

  const save = async (values: Pick<PackageLine, 'description' | 'quantity' | 'stain'>) => {
    try {
      if (editingLine) await updateLine.mutateAsync({ id: editingLine.id, changes: values });
      else {
        await createLine.mutateAsync({
          ...values,
          workOrderId: batch.workOrderId,
          batchId: batch.id,
          clientId: batch.clientId,
          clientJobId: batch.clientJobId,
        });
      }
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(editingLine ? 'Package line saved' : `${values.description} × ${values.quantity} added`);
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
    toast.success('Package line removed');
  };

  return (
    <Section
      title={`Packing${total ? ` (${plural(total, 'package')})` : ''}`}
      actions={
        <IconButton icon={editing === 'new' ? X : Plus} label={editing === 'new' ? 'Cancel' : 'Add package line'} active={editing === 'new'} onClick={() => setEditing(editing === 'new' ? null : 'new')} />
      }
    >
      {clientJob?.packingStyle && (
        <p className="text-xs text-accent-100">
          <span className="text-muted-300">{clientJob.name} packing style:</span> {clientJob.packingStyle}
        </p>
      )}

      {(editing === 'new' || editingLine) && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <PackageLineForm
            key={editing}
            initial={editingLine}
            suggestions={suggestions}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            submitting={createLine.isPending || updateLine.isPending}
          />
        </div>
      )}

      {lines.isLoading && <Spinner className="h-5 w-5" />}
      {lines.error && <ErrorState message={lines.error.message} onRetry={() => lines.refetch()} />}
      {!lines.isLoading && packed.length === 0 && editing !== 'new' && (
        <p className="text-muted-300">Nothing packed yet. Use + to add a package line, e.g. Superking Set × 2.</p>
      )}

      {packed.map((line) => (
        <div key={line.id} className="flex items-center gap-2 border-l-2 border-accent-400 pl-3">
          <p className="min-w-0 flex-1 truncate">
            <span className="font-bold">{line.description}</span> <span className="text-accent-300">× {line.quantity}</span>
          </p>
          {line.stain && <Badge tone="danger">Stain</Badge>}
          <IconButton icon={Pencil} label={`Edit ${line.description}`} onClick={() => setEditing(line.id)} />
          <IconButton icon={Trash2} label={`Remove ${line.description}`} onClick={() => remove(line)} disabled={removeLine.isPending} />
        </div>
      ))}

      {/* The label designs this batch prints with (each only when there's a choice) */}
      <DesignChoice kind="package" batch={batch} designs={designs} jobType={clientJob?.jobType} />
      <DesignChoice kind="stain" batch={batch} designs={designs} jobType={clientJob?.jobType} />

      {packed.length > 0 && (
        <>
          <Button variant="secondary" icon={Printer} onClick={() => setShowLabels(!showLabels)}>
            {showLabels ? 'Hide labels' : `Labels (${total})`}
          </Button>
          {showLabels && <LabelPrintPicker labels={labels} />}
        </>
      )}
    </Section>
  );
}

const DESIGN_CHOICE_TEXT: Record<BatchDesignKind, { label: string; hint: string; toast: string }> = {
  package: { label: 'Package label', hint: 'The design this batch’s packages print with.', toast: 'Package labels' },
  stain: { label: 'Stained label', hint: 'The design this batch’s stain packages print with.', toast: 'Stained labels' },
};

// The batch's label design of one kind, when there's more than one to choose from. The design the batch would follow
// anyway (its Client Job type's, else the Default) is saved as "none", so the batch keeps following it if that changes.
function DesignChoice({ kind, batch, designs, jobType }: { kind: BatchDesignKind; batch: Batch; designs: LabelDesign[]; jobType?: JobType }) {
  const updateBatch = batchHooks.useUpdate();
  const ofKind = designs.filter((design) => design.kind === kind);
  if (ofKind.length < 2) return null;

  const defaultDesign = defaultDesignFor(kind, designs);
  const forJobType = jobTypeDesign(kind, jobType, designs);
  const jobTypeName = JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label;
  const followed = followedDesign(kind, jobType, designs);
  const current = batchDesignFor(kind, batch, designs, jobType);
  const text = DESIGN_CHOICE_TEXT[kind];

  const choose = async (id: string) => {
    try {
      await updateBatch.mutateAsync({ id: batch.id, changes: { [BATCH_DESIGN_FIELD[kind]]: id === followed?.id ? null : id } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${text.toast}: ${designs.find((design) => design.id === id)?.name ?? 'design'}`);
  };

  return (
    <Field label={text.label} hint={text.hint}>
      <Select
        options={ofKind.map((design) => ({
          value: design.id,
          label:
            design.id === forJobType?.id && jobTypeName
              ? `${design.name} (${jobTypeName} default)`
              : design.id === defaultDesign?.id
                ? `${design.name} (Default)`
                : design.name,
        }))}
        value={current?.id ?? ''}
        onChange={(e) => choose(e.target.value)}
        disabled={updateBatch.isPending}
      />
    </Field>
  );
}

interface PackageLineFormProps {
  initial?: PackageLine;
  suggestions: string[];
  onSubmit: (values: Pick<PackageLine, 'description' | 'quantity' | 'stain'>) => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
}

// Description (typed, or picked from ones used before), how many, and whether it's a stain that can't be removed
function PackageLineForm({ initial, suggestions, onSubmit, onCancel, submitting }: PackageLineFormProps) {
  const [description, setDescription] = useState(initial?.description ?? '');
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [stain, setStain] = useState(initial?.stain ?? false);
  const [errors, setErrors] = useState<{ description?: string; quantity?: string }>({});
  const listId = useId();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const count = toPositiveWholeNumber(quantity);
    const next: typeof errors = {};
    if (!description.trim()) next.description = 'Describe the package, e.g. Superking Set';
    if (count === null) next.quantity = 'How many? 1 or more';
    setErrors(next);
    if (Object.keys(next).length || count === null) return;
    await onSubmit({ description: description.trim(), quantity: count, stain });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Package" required error={errors.description} hint="Pick one used before or type a new one">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} list={listId} aria-invalid={Boolean(errors.description)} autoFocus={!initial} />
          <datalist id={listId}>
            {suggestions.map((text) => (
              <option key={text} value={text} />
            ))}
          </datalist>
        </Field>
        <Field label="How many" required error={errors.quantity} hint="Identical packages: one label each">
          <Input type="number" min={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={Boolean(errors.quantity)} />
        </Field>
      </FieldRow>
      <CheckChip checked={stain} onChange={() => setStain(!stain)}>
        Stain can’t be removed (packed on its own, stained label)
      </CheckChip>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={initial ? 'Save' : 'Add package'} />
    </form>
  );
}
