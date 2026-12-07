import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import type { ProcessStep, ProcessStepType, StepBatch } from '../../types/process_step_interface';
import type { Batch, BatchQueue } from '../../types/batch_interface';
import type { NewStep } from '../../services/process_step_service';
import { CheckChip, Choice, Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { plural, toggleIn, toPositiveWholeNumber } from '../../functions/shared_functions';
import { IconButton } from '../../components/ui/IconButton';
import { Toggle } from '../../components/ui/Toggle';
import {
  HANG_DRY_DAY_OPTIONS,
  STEP_EQUIPMENT_TYPES,
  expectedEnd,
  formatStepTime,
  hangDryEnd,
  loadsDried,
  loadsLeftToDry,
  lastProgramFor,
  mainCategory,
  runningByEquipment,
  stepAllowsSeveralEquipment,
  stepNeedsEquipment,
  stepTypeLabel,
  suggestMachine,
  suggestRecipe,
} from '../../functions/process_step_functions';
import type { Equipment } from '../../types/equipment_interface';
import { itemHooks } from '../../hooks/catalogHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { confirmDialog } from '../../stores/confirmStore';
import { formatProgramSettings } from '../../functions/equipment_functions';
import { batchLabel, isActiveBatch } from '../../functions/batch_functions';
import { fromDateTimeInput, toDateTimeInput, workOrderName } from '../../functions/work_order_functions';
import { amountsForLoads, fromAmountRows, toAmountRows } from '../../functions/washing_functions';
import type { AmountRow } from '../../functions/washing_functions';
import { AmountRows } from '../products/AmountRows';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { userHooks, useCurrentUser } from '../../hooks/userHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';

interface StepFormProps {
  type: ProcessStepType;
  initial?: ProcessStep; // Editing a step; otherwise a new one for `batch`
  batch: Batch; // The batch the form was opened from (always in the step)
  queued?: BatchQueue | null; // A new step from the batch's queue (James, 2026-12-07): its machine, program, recipe and products
  onSubmit: (values: NewStep) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Start (or log, or edit) a wash, dry, hang dry, iron or treatment step: machine(s), programs, products, the batches
// in it (with net / tag numbers when they share a machine), who, and when.
export function StepForm({ type, initial, batch, queued, onSubmit, onCancel, submitting }: StepFormProps) {
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: washPrograms = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: users = [] } = userHooks.useList();
  const { data: me } = useCurrentUser();
  const { data: allBatches = [] } = batchHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();

  const { data: items = [] } = itemHooks.useList();
  const { data: clientJob } = clientJobHooks.useOne(batch.clientJobId);
  const { data: runningSteps = [] } = processStepHooks.useRunning();
  const finishStep = processStepHooks.useFinish();

  // What the operator has chosen. null = not chosen yet, so a new step shows the suggestion instead.
  // From the queue (a new step only): what was saved there is the starting choice, products included
  const fromQueue = !initial && queued ? queued : null;
  const [equipmentChoice, setEquipmentChoice] = useState<string[] | null>(initial ? initial.equipmentIds : fromQueue ? [fromQueue.equipmentId] : null);
  const [programChoice, setProgramChoice] = useState<string | null>(initial ? initial.machineProgram : fromQueue ? fromQueue.machineProgram : null);
  const [recipeChoice, setRecipeChoice] = useState<string | null>(initial ? (initial.washProgramId ?? '') : fromQueue ? (fromQueue.washProgramId ?? '') : null);
  const [productRows, setProductRows] = useState<AmountRow[]>(toAmountRows(initial?.products ?? fromQueue?.products ?? []));
  // Until someone changes the products by hand, they follow the recipe and the loads (an existing step, or one from
  // the queue, keeps its own)
  const [productsEdited, setProductsEdited] = useState(Boolean(initial || fromQueue));
  const [batches, setBatches] = useState<StepBatch[]>(initial?.batches ?? [{ batchId: batch.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '' }]);
  const [dryLoads, setDryLoads] = useState<Record<string, string>>({}); // Typed loads per batch (dry steps)
  const [dryByDays, setDryByDays] = useState<'1' | '2'>(() => {
    // Editing a hang dry: the days it was expected to take, rounded
    if (initial?.type === 'hang-dry' && initial.expectedEndAt) {
      const days = (new Date(initial.expectedEndAt).getTime() - new Date(initial.startedAt).getTime()) / 86_400_000;
      return days > 1.5 ? '2' : '1';
    }
    return '1';
  });
  const [operatorId, setOperatorId] = useState(initial?.operator.uid ?? '');
  const [started, setStarted] = useState(toDateTimeInput(initial?.startedAt ?? new Date().toISOString()));
  const [finished, setFinished] = useState(Boolean(initial?.endedAt));
  const [ended, setEnded] = useState(toDateTimeInput(initial?.endedAt ?? new Date().toISOString()));
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string>();

  const several = stepAllowsSeveralEquipment(type);
  const usesProducts = type === 'wash' || type === 'treatment';

  // Other active batches that could share this step, labelled "B2 Twin · Villa Sol"
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);
  const batchById = useMemo(() => new Map(allBatches.map((b) => [b.id, b])), [allBatches]);
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const describe = (b: Batch) => `${batchLabel(b)} · ${workOrderName(jobById.get(b.clientJobId), clientNames.get(b.clientId))}`;
  const addable = allBatches.filter((b) => isActiveBatch(b) && (b.itemLines ?? []).length > 0 && !batches.some((entry) => entry.batchId === b.id));

  // The loads in this step: each batch's loads (1 when not entered), added up
  const batchOf = (batchId: string) => batchById.get(batchId) ?? (batchId === batch.id ? batch : undefined);

  // Dry steps: loads already dried per batch (other steps only), so the next dry starts at what's left
  const { data: batchSteps = [] } = processStepHooks.useForBatches(type === 'dry' ? batches.map((entry) => entry.batchId) : []);
  const otherSteps = batchSteps.filter((step) => step.id !== initial?.id);
  const dryLoadsText = (batchId: string) => {
    if (dryLoads[batchId] !== undefined) return dryLoads[batchId];
    const saved = initial?.batches.find((entry) => entry.batchId === batchId)?.loads;
    if (saved !== undefined && saved !== null) return String(saved);
    const b = batchOf(batchId);
    const left = loadsLeftToDry(b?.loads, loadsDried(batchId, otherSteps, b?.loads));
    return left === null ? '' : String(left);
  };

  // The loads in this step: for a dry, the loads going in; otherwise each batch's loads (1 when not entered)
  const loads = batches.reduce((total, entry) => {
    if (type === 'dry') return total + (toPositiveWholeNumber(dryLoadsText(entry.batchId)) ?? batchOf(entry.batchId)?.loads ?? 1);
    return total + (batchOf(entry.batchId)?.loads ?? 1);
  }, 0);

  // Machines running other steps right now (not this one, when editing)
  const running = useMemo(() => runningByEquipment(runningSteps.filter((step) => step.id !== initial?.id)), [runningSteps, initial?.id]);

  // ---- Suggestions for a new step (each can be changed; once changed, the choice stays) ----
  const suggestedMachine = !initial && !several ? suggestMachine(equipment, type, running, loads) : undefined;
  const equipmentIds = equipmentChoice ?? (suggestedMachine ? [suggestedMachine.id] : []);
  const suggestedRecipe = !initial && type === 'wash' ? suggestRecipe(mainCategory(batch.itemLines ?? [], itemById), washPrograms, clientJob) : undefined;
  const washProgramId = recipeChoice ?? suggestedRecipe?.id ?? '';
  const washProgram = washPrograms.find((program) => program.id === washProgramId);

  // Machines of the right kind: available ones, plus any already chosen
  const choosableEquipment = equipment.filter(
    (machine) => STEP_EQUIPMENT_TYPES[type].includes(machine.type) && (machine.status !== 'out-of-service' || equipmentIds.includes(machine.id)),
  );
  const chosenMachine = equipmentIds.length === 1 ? equipment.find((machine) => machine.id === equipmentIds[0]) : undefined;
  const machinePrograms = chosenMachine?.programs ?? [];

  // The machine program used last time with this recipe on this machine (only if the machine still has it)
  const { data: recipeSteps = [] } = processStepHooks.useForRecipe(type === 'wash' && washProgramId ? washProgramId : undefined);
  const lastProgram = chosenMachine ? lastProgramFor(recipeSteps, chosenMachine.id) : '';
  const suggestedProgram = !initial && machinePrograms.some((program) => program.name === lastProgram) ? lastProgram : '';
  const machineProgram = programChoice ?? suggestedProgram;

  // "Washer 1 (in use until 10:05)"
  const machineLabel = (machine: Equipment) => {
    const step = running.get(machine.id);
    if (!step) return machine.name;
    return `${machine.name} (in use${step.expectedEndAt ? ` until ${formatStepTime(step.expectedEndAt)}` : ''})`;
  };

  // The recipe's per-load amounts × the loads, until the products are changed by hand
  const shownRows = !productsEdited && washProgram ? toAmountRows(amountsForLoads(washProgram.products ?? [], loads)) : productRows;
  const editProducts = (rows: AmountRow[]) => {
    setProductRows(rows);
    setProductsEdited(true);
  };
  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);

  const operator = users.find((user) => user.id === (operatorId || me?.id)) ?? me;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (stepNeedsEquipment(type) && equipmentIds.length === 0) return setError(`Choose the ${type === 'iron' ? 'iron' : 'machine'} used.`);
    if (!operator) return setError('Choose who did it.');
    const startedAt = fromDateTimeInput(started);
    if (!startedAt) return setError('Enter when it started.');
    const endedAt = finished ? fromDateTimeInput(ended) : null;
    if (finished && !endedAt) return setError('Enter when it finished.');
    if (endedAt && endedAt < startedAt) return setError('It can’t finish before it started.');
    const checked = fromAmountRows(usesProducts ? shownRows : [], productNames);
    if ('error' in checked) return setError(checked.error);
    // Dry steps: each batch's loads must be a whole number (or empty = not recorded)
    const stepBatches: StepBatch[] = [];
    for (const entry of batches) {
      const row: StepBatch = { batchId: entry.batchId, workOrderId: entry.workOrderId, tag: entry.tag.trim() };
      if (type === 'dry') {
        const text = dryLoadsText(entry.batchId).trim();
        const value = toPositiveWholeNumber(text);
        if (text && value === null) return setError('Loads must be a whole number above 0, or empty');
        row.loads = value;
      }
      stepBatches.push(row);
    }
    // The end: a hang dry takes the chosen days; otherwise from the machine program's minutes
    const minutes = machinePrograms.find((program) => program.name === machineProgram)?.minutes ?? null;
    const expectedEndAt = type === 'hang-dry' ? hangDryEnd(startedAt, Number(dryByDays)) : expectedEnd(startedAt, minutes);
    setError(undefined);

    // A machine still running another step: offer to finish that one when this one starts (someone may have
    // forgotten to press Finish). Either way this step goes ahead.
    const busy = [...new Set(equipmentIds.map((id) => running.get(id)).filter((step): step is ProcessStep => Boolean(step)))];
    for (const other of busy) {
      const machineNames = other.equipmentIds.filter((id) => equipmentIds.includes(id)).map((id) => equipment.find((m) => m.id === id)?.name ?? 'The machine');
      const batchNames = other.batches.map((entry) => (batchById.get(entry.batchId) ? batchLabel(batchById.get(entry.batchId) as Batch) : 'a batch')).join(', ');
      const finishIt = await confirmDialog({
        title: `${machineNames.join(' and ')} ${machineNames.length > 1 ? 'are' : 'is'} still running`,
        message: `${stepTypeLabel(other.type)} of ${batchNames}, started ${formatStepTime(other.startedAt)} by ${other.operator.name}. Finish it now, as this one starts?`,
        confirmLabel: 'Yes, finish it',
        cancelLabel: 'No, leave it running',
      });
      if (finishIt) {
        try {
          await finishStep.mutateAsync({ id: other.id, endedAt: startedAt < other.startedAt ? other.startedAt : startedAt });
        } catch {
          return; // The error message is shown automatically; nothing is started
        }
      }
    }

    await onSubmit({
      type,
      equipmentIds,
      machineProgram,
      washProgramId: type === 'wash' ? washProgramId || null : null,
      products: checked.entries,
      batches: stepBatches,
      operator: { uid: operator.id, name: operator.name },
      startedAt,
      expectedEndAt,
      endedAt,
      note,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {/* Machine(s) */}
      {STEP_EQUIPMENT_TYPES[type].length > 0 &&
        (choosableEquipment.length === 0 ? (
          <p className="text-xs text-muted-300">No {type === 'treatment' ? '"Other"' : stepTypeLabel(type).toLowerCase()} equipment set up yet (Setup → Equipment).</p>
        ) : several ? (
          <fieldset>
            <legend className="mb-1 block text-xs font-medium text-accent-400">
              Equipment{stepNeedsEquipment(type) && <span className="text-danger-400"> *</span>}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {choosableEquipment.map((machine) => (
                <CheckChip key={machine.id} checked={equipmentIds.includes(machine.id)} onChange={() => setEquipmentChoice(toggleIn(equipmentIds, machine.id))}>
                  {machineLabel(machine)}
                </CheckChip>
              ))}
            </div>
          </fieldset>
        ) : (
          <FieldRow>
            <Field
              label={type === 'wash' ? 'Washer' : 'Dryer'}
              required
              hint={
                equipmentChoice === null && suggestedMachine
                  ? `Suggested: free and fits ${plural(loads, 'load')}`
                  : !initial && !suggestedMachine && equipmentChoice === null
                    ? 'None free right now'
                    : undefined
              }
            >
              <Select
                placeholder="Choose…"
                options={choosableEquipment.map((machine) => ({ value: machine.id, label: machineLabel(machine) }))}
                value={equipmentIds[0] ?? ''}
                onChange={(e) => {
                  setEquipmentChoice(e.target.value ? [e.target.value] : []);
                  setProgramChoice(null); // The new machine's program is suggested again
                }}
              />
            </Field>
            <Field label="Machine program" hint={programChoice === null && suggestedProgram ? 'Suggested: used last time with this recipe' : undefined}>
              <Select
                placeholder={machinePrograms.length ? 'Not set' : 'No programs'}
                options={machinePrograms.map((program) => {
                  const settings = formatProgramSettings(program, chosenMachine?.type ?? 'other');
                  return { value: program.name, label: settings ? `${program.name} · ${settings}` : program.name };
                })}
                value={machineProgram}
                onChange={(e) => setProgramChoice(e.target.value)}
                disabled={machinePrograms.length === 0}
              />
            </Field>
          </FieldRow>
        ))}

      {/* Our recipe: fills in the products */}
      {type === 'wash' && (
        <Field
          label="Wash recipe"
          hint={
            recipeChoice === null && suggestedRecipe
              ? clientJob?.washProgramOverrides?.some((entry) => entry.washProgramId === suggestedRecipe.id)
                ? `Suggested: ${clientJob.name}'s own recipe for these items`
                : 'Suggested: the default for these items'
              : undefined
          }
        >
          <Select
            placeholder="Not set"
            options={washPrograms.filter((p) => p.status !== 'inactive' || p.id === washProgramId).map((p) => ({ value: p.id, label: p.name }))}
            value={washProgramId}
            onChange={(e) => {
              setRecipeChoice(e.target.value);
              setProductsEdited(false); // A newly chosen recipe fills the products in again
              setProgramChoice(null); // …and suggests the machine program used last time with it
            }}
          />
        </Field>
      )}

      {/* Products actually used (in total) */}
      {usesProducts && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-accent-400">Products used</p>
          {type === 'wash' && washProgram && !productsEdited && (
            <p className="text-xs text-muted-300">
              {washProgram.name} for {plural(loads, 'load')} (per-load amounts × {loads}). Change them if you used something different.
            </p>
          )}
          <AmountRows rows={shownRows} onChange={editProducts} products={products} />
        </div>
      )}

      {/* Batches in this step */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Batches{batches.length > 1 ? ' (sharing, each in its own net)' : ''}</p>
        {type === 'dry' && (
          <p className="text-xs text-muted-300">
            Loads: how many of each batch go in this dryer (filled in as what's left to dry; batches dry in smaller loads).
          </p>
        )}
        {batches.map((entry, index) => {
          const b = batchById.get(entry.batchId) ?? (entry.batchId === batch.id ? batch : undefined);
          return (
            <div key={entry.batchId} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">{b ? describe(b) : 'Deleted batch'}</span>
              {type === 'dry' && (
                <Input
                  className="!w-20"
                  inputMode="numeric"
                  placeholder="Loads"
                  value={dryLoadsText(entry.batchId)}
                  onChange={(e) => setDryLoads({ ...dryLoads, [entry.batchId]: e.target.value })}
                  aria-label={`Loads of ${b ? batchLabel(b) : 'the batch'} in this dryer`}
                />
              )}
              <Input
                className="!w-24"
                placeholder="Net / tag"
                value={entry.tag}
                onChange={(e) => setBatches(batches.map((x, i) => (i === index ? { ...x, tag: e.target.value } : x)))}
                aria-label="Net or tag number"
              />
              {entry.batchId !== batch.id && <IconButton icon={Trash2} label="Take this batch out" onClick={() => setBatches(batches.filter((_, i) => i !== index))} />}
            </div>
          );
        })}
        {addable.length > 0 && (
          <Select
            placeholder="Add another batch to this step…"
            options={addable.map((b) => ({ value: b.id, label: describe(b) }))}
            value=""
            onChange={(e) => {
              const added = batchById.get(e.target.value);
              if (added) setBatches([...batches, { batchId: added.id, workOrderId: added.workOrderId, tag: added.tag ?? '' }]);
            }}
            aria-label="Add another batch"
          />
        )}
      </div>

      {/* Hang drying takes a day or two */}
      {type === 'hang-dry' && (
        <Choice label="Should be dry in" options={[...HANG_DRY_DAY_OPTIONS]} value={dryByDays} onChange={setDryByDays} />
      )}

      {/* Who and when */}
      <FieldRow>
        <Field label="Who">
          <Select options={users.map((user) => ({ value: user.id, label: user.name }))} value={operatorId || me?.id || ''} onChange={(e) => setOperatorId(e.target.value)} />
        </Field>
        <Field label="Started">
          <Input type="datetime-local" value={started} onChange={(e) => setStarted(e.target.value)} />
        </Field>
      </FieldRow>
      <Toggle checked={finished} onChange={setFinished} label="Already finished" description="Logging a step after it's done" />
      {finished && (
        <Field label="Finished">
          <Input type="datetime-local" value={ended} onChange={(e) => setEnded(e.target.value)} />
        </Field>
      )}
      <Field label="Note">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      </Field>

      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={initial ? 'Save step' : finished ? `Log ${stepTypeLabel(type).toLowerCase()}` : `Start ${stepTypeLabel(type).toLowerCase()}`} />
    </form>
  );
}
