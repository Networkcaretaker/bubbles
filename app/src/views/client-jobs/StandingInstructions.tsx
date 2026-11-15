import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import type { ClientJob, InspectionLevel, WashProgramOverride } from '../../types/client_job_interface';
import type { WashProgram } from '../../types/wash_program_interface';
import type { ItemCategory } from '../../types/item_interface';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { Toggle } from '../../components/ui/Toggle';
import { NotSet } from '../../components/ui/States';
import { INSPECTION_LEVEL_OPTIONS } from '../../functions/client_functions';
import { ITEM_CATEGORY_OPTIONS, itemCategoryLabel } from '../../functions/catalog_functions';
import { numberToText, plural, toPositiveWholeNumber } from '../../functions/shared_functions';

// ---------- Read-only view: shown on the Client Job page, and later at the top of every batch for the job ----------

export function StandingInstructionsView({ job }: { job: ClientJob }) {
  const level = INSPECTION_LEVEL_OPTIONS.find((option) => option.value === job.inspectionLevel);
  return (
    <>
      <p>
        <span className="text-muted-300">Usual turnaround:</span> {job.turnaroundDays ? plural(job.turnaroundDays, 'day') : <NotSet />}
      </p>
      <p>
        <span className="text-muted-300">Inspection:</span>{' '}
        {level ? (
          <>
            {level.label} <span className="text-muted-300">({level.description.toLowerCase()})</span>
          </>
        ) : (
          <NotSet />
        )}
      </p>
      <p>
        <span className="text-muted-300">Keep bags separate:</span>{' '}
        {job.keepBagsSeparate === undefined ? <NotSet /> : job.keepBagsSeparate ? 'Yes, each bag is its own batch' : 'No'}
      </p>
      <p>
        <span className="text-muted-300">Packing style:</span> {job.packingStyle || <NotSet />}
      </p>
      <div>
        <p className="text-muted-300">Instructions:</p>
        {job.instructions ? <p className="whitespace-pre-wrap font-medium">{job.instructions}</p> : <NotSet>None</NotSet>}
      </div>
    </>
  );
}

// Wash program overrides, one line per category
export function WashOverridesView({ job, programs }: { job: ClientJob; programs: WashProgram[] }) {
  const overrides = job.washProgramOverrides ?? [];
  if (!overrides.length) return <p className="text-muted-300">None: every category uses its default wash program.</p>;
  const byId = new Map(programs.map((program) => [program.id, program]));
  return (
    <>
      {overrides.map((override) => {
        const program = byId.get(override.washProgramId);
        return (
          <p key={override.category} className="flex justify-between gap-2">
            <span className="text-muted-300">{itemCategoryLabel(override.category)}</span>
            {program ? (
              <Link to={`/wash-programs/${program.id}`} className="font-bold hover:text-accent-300">
                {program.name}
              </Link>
            ) : (
              <span className="font-bold text-danger-300">Deleted program</span>
            )}
          </p>
        );
      })}
    </>
  );
}

// ---------- Standing instructions form ----------

export type StandingInstructionsValues = Required<
  Pick<ClientJob, 'turnaroundDays' | 'inspectionLevel' | 'keepBagsSeparate' | 'packingStyle' | 'instructions'>
>;

export function StandingInstructionsForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<StandingInstructionsValues>) {
  const [days, setDays] = useState(numberToText(initial.turnaroundDays));
  const [inspectionLevel, setInspectionLevel] = useState<InspectionLevel>(initial.inspectionLevel);
  const [keepBagsSeparate, setKeepBagsSeparate] = useState(initial.keepBagsSeparate);
  const [packingStyle, setPackingStyle] = useState(initial.packingStyle);
  const [instructions, setInstructions] = useState(initial.instructions);
  const [daysError, setDaysError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const turnaroundDays = toPositiveWholeNumber(days);
    if (days.trim() && turnaroundDays === null) {
      setDaysError('Enter a number of days above 0, or leave it empty');
      return;
    }
    setDaysError(undefined);
    await onSubmit({ turnaroundDays, inspectionLevel, keepBagsSeparate, packingStyle: packingStyle.trim(), instructions: instructions.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Usual turnaround (days)" error={daysError} hint="Fills in the due date on new work orders">
          <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} aria-invalid={Boolean(daysError)} />
        </Field>
        <Field label="Inspection level" hint={INSPECTION_LEVEL_OPTIONS.find((o) => o.value === inspectionLevel)?.description}>
          <Select options={INSPECTION_LEVEL_OPTIONS} value={inspectionLevel} onChange={(e) => setInspectionLevel(e.target.value as InspectionLevel)} />
        </Field>
      </FieldRow>
      <Toggle
        label="Keep bags separate"
        description="Each bag the client sends becomes its own batch"
        checked={keepBagsSeparate}
        onChange={setKeepBagsSeparate}
      />
      <Field label="Packing style" hint="A hint for staff at packing">
        <Input placeholder="e.g. Bed sets, towels by size" value={packingStyle} onChange={(e) => setPackingStyle(e.target.value)} />
      </Field>
      <Field label="Instructions" hint="One agreed text everyone works to. Use Notes for comments and history.">
        <Textarea
          placeholder="e.g. Fold towels in threes. Gate code 4471."
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={4}
        />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Wash program overrides form: item category → wash program ----------

interface WashOverridesFormProps extends SectionFormProps<WashProgramOverride[]> {
  programs: WashProgram[];
}

export function WashOverridesForm({ initial, programs, onSubmit, onCancel, submitting }: WashOverridesFormProps) {
  const [rows, setRows] = useState<{ category: ItemCategory | ''; washProgramId: string }[]>(initial);
  const [error, setError] = useState<string>();

  // Active programs, plus any inactive one already used here so it still shows
  const programOptions = programs
    .filter((program) => program.status === 'active' || initial.some((row) => row.washProgramId === program.id))
    .map((program) => ({ value: program.id, label: program.status === 'active' ? program.name : `${program.name} (inactive)` }));

  const update = (index: number, changes: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (rows.some((row) => !row.category || !row.washProgramId)) {
      setError('Choose a category and a program on every row, or remove the row');
      return;
    }
    const categories = rows.map((row) => row.category);
    if (new Set(categories).size !== categories.length) {
      setError('Each category can only have one override');
      return;
    }
    setError(undefined);
    await onSubmit(rows as WashProgramOverride[]);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No overrides: every category uses its default program.</p>}
      {programOptions.length === 0 && <p className="text-sm text-muted-300">Add wash programs under Setup → Wash Programs first.</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex items-end gap-2">
          <Field label="Category" className="flex-1">
            <Select placeholder="Choose…" options={ITEM_CATEGORY_OPTIONS} value={row.category} onChange={(e) => update(index, { category: e.target.value as ItemCategory })} />
          </Field>
          <Field label="Wash program" className="flex-1">
            <Select placeholder="Choose…" options={programOptions} value={row.washProgramId} onChange={(e) => update(index, { washProgramId: e.target.value })} />
          </Field>
          <IconButton icon={Trash2} label="Remove override" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
        </div>
      ))}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button
        variant="secondary"
        icon={Plus}
        onClick={() => setRows((current) => [...current, { category: '', washProgramId: '' }])}
        disabled={programOptions.length === 0}
      >
        Add override
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
