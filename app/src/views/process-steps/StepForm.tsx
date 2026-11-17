import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProcessStep, ProcessStepType, StepBatch, StepProduct } from '../../types/process_step_interface';
import type { Batch } from '../../types/batch_interface';
import type { NewStep } from '../../services/process_step_service';
import { CheckChip, Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { toggleIn } from '../../functions/shared_functions';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { Toggle } from '../../components/ui/Toggle';
import { STEP_EQUIPMENT_TYPES, expectedEnd, stepAllowsSeveralEquipment, stepNeedsEquipment, stepTypeLabel } from '../../functions/process_step_functions';
import { formatProgramSettings } from '../../functions/equipment_functions';
import { batchLabel, isActiveBatch } from '../../functions/batch_functions';
import { fromDateTimeInput, toDateTimeInput, workOrderName } from '../../functions/work_order_functions';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { userHooks, useCurrentUser } from '../../hooks/userHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';

interface StepFormProps {
  type: ProcessStepType;
  initial?: ProcessStep; // Editing a step; otherwise a new one for `batch`
  batch: Batch; // The batch the form was opened from (always in the step)
  onSubmit: (values: NewStep) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Start (or log, or edit) a wash, dry, hang dry, iron or treatment step: machine(s), programs, products, the batches
// in it (with net / tag numbers when they share a machine), who, and when.
export function StepForm({ type, initial, batch, onSubmit, onCancel, submitting }: StepFormProps) {
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: washPrograms = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: users = [] } = userHooks.useList();
  const { data: me } = useCurrentUser();
  const { data: allBatches = [] } = batchHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();

  const [equipmentIds, setEquipmentIds] = useState<string[]>(initial?.equipmentIds ?? []);
  const [machineProgram, setMachineProgram] = useState(initial?.machineProgram ?? '');
  const [washProgramId, setWashProgramId] = useState(initial?.washProgramId ?? '');
  const [stepProducts, setStepProducts] = useState<StepProduct[]>(initial?.products ?? []);
  const [batches, setBatches] = useState<StepBatch[]>(initial?.batches ?? [{ batchId: batch.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '' }]);
  const [operatorId, setOperatorId] = useState(initial?.operator.uid ?? '');
  const [started, setStarted] = useState(toDateTimeInput(initial?.startedAt ?? new Date().toISOString()));
  const [finished, setFinished] = useState(Boolean(initial?.endedAt));
  const [ended, setEnded] = useState(toDateTimeInput(initial?.endedAt ?? new Date().toISOString()));
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string>();

  const several = stepAllowsSeveralEquipment(type);
  const usesProducts = type === 'wash' || type === 'treatment';

  // Machines of the right kind: available ones, plus any already chosen
  const choosableEquipment = equipment.filter(
    (machine) => STEP_EQUIPMENT_TYPES[type].includes(machine.type) && (machine.status !== 'out-of-service' || equipmentIds.includes(machine.id)),
  );
  const chosenMachine = equipmentIds.length === 1 ? equipment.find((machine) => machine.id === equipmentIds[0]) : undefined;
  const machinePrograms = chosenMachine?.programs ?? [];
  const washProgram = washPrograms.find((program) => program.id === washProgramId);

  // Other active batches that could share this step, labelled "B2 Twin · Villa Sol"
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);
  const batchById = useMemo(() => new Map(allBatches.map((b) => [b.id, b])), [allBatches]);
  const describe = (b: Batch) => `${batchLabel(b)} · ${workOrderName(jobById.get(b.clientJobId), clientNames.get(b.clientId))}`;
  const addable = allBatches.filter((b) => isActiveBatch(b) && (b.itemLines ?? []).length > 0 && !batches.some((entry) => entry.batchId === b.id));

  const chooseWashProgram = (id: string) => {
    setWashProgramId(id);
    // Fill in the recipe's products, unless products have already been entered
    const program = washPrograms.find((p) => p.id === id);
    if (program && stepProducts.length === 0) setStepProducts(program.products.map((p) => ({ productId: p.productId, amount: p.amount })));
  };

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
    const products = stepProducts.filter((p) => p.productId).map((p) => ({ productId: p.productId, amount: p.amount.trim() }));
    // The end is estimated from the machine program's minutes
    const minutes = machinePrograms.find((program) => program.name === machineProgram)?.minutes ?? null;
    setError(undefined);
    await onSubmit({
      type,
      equipmentIds,
      machineProgram,
      washProgramId: type === 'wash' ? washProgramId || null : null,
      products: usesProducts ? products : [],
      batches: batches.map((entry) => ({ ...entry, tag: entry.tag.trim() })),
      operator: { uid: operator.id, name: operator.name },
      startedAt,
      expectedEndAt: expectedEnd(startedAt, minutes),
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
                <CheckChip key={machine.id} checked={equipmentIds.includes(machine.id)} onChange={() => setEquipmentIds(toggleIn(equipmentIds, machine.id))}>
                  {machine.name}
                </CheckChip>
              ))}
            </div>
          </fieldset>
        ) : (
          <FieldRow>
            <Field label={type === 'wash' ? 'Washer' : 'Dryer'} required>
              <Select
                placeholder="Choose…"
                options={choosableEquipment.map((machine) => ({ value: machine.id, label: machine.name }))}
                value={equipmentIds[0] ?? ''}
                onChange={(e) => {
                  setEquipmentIds(e.target.value ? [e.target.value] : []);
                  setMachineProgram('');
                }}
              />
            </Field>
            <Field label="Machine program">
              <Select
                placeholder={machinePrograms.length ? 'Not set' : 'No programs'}
                options={machinePrograms.map((program) => {
                  const settings = formatProgramSettings(program, chosenMachine?.type ?? 'other');
                  return { value: program.name, label: settings ? `${program.name} · ${settings}` : program.name };
                })}
                value={machineProgram}
                onChange={(e) => setMachineProgram(e.target.value)}
                disabled={machinePrograms.length === 0}
              />
            </Field>
          </FieldRow>
        ))}

      {/* Our recipe: fills in the products */}
      {type === 'wash' && (
        <Field label="Wash recipe" hint={washProgram ? 'Its products are filled in below; change them if different' : undefined}>
          <Select
            placeholder="Not set"
            options={washPrograms.filter((p) => p.status !== 'inactive' || p.id === washProgramId).map((p) => ({ value: p.id, label: p.name }))}
            value={washProgramId}
            onChange={(e) => chooseWashProgram(e.target.value)}
          />
        </Field>
      )}

      {/* Products actually used */}
      {usesProducts && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-accent-400">Products used</p>
          {stepProducts.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <Select
                className="min-w-0 flex-[2]"
                placeholder="Choose a product…"
                options={products.filter((p) => p.status !== 'inactive' || p.id === row.productId).map((p) => ({ value: p.id, label: p.name }))}
                value={row.productId}
                onChange={(e) => setStepProducts(stepProducts.map((r, i) => (i === index ? { ...r, productId: e.target.value } : r)))}
                aria-label="Product"
              />
              <Input
                className="min-w-0 flex-1"
                placeholder="Amount, e.g. 50 ml"
                value={row.amount}
                onChange={(e) => setStepProducts(stepProducts.map((r, i) => (i === index ? { ...r, amount: e.target.value } : r)))}
                aria-label="Amount"
              />
              <IconButton icon={Trash2} label="Remove product" onClick={() => setStepProducts(stepProducts.filter((_, i) => i !== index))} />
            </div>
          ))}
          <Button variant="secondary" onClick={() => setStepProducts([...stepProducts, { productId: '', amount: '' }])}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>
      )}

      {/* Batches in this step */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Batches{batches.length > 1 ? ' (sharing, each in its own net)' : ''}</p>
        {batches.map((entry, index) => {
          const b = batchById.get(entry.batchId) ?? (entry.batchId === batch.id ? batch : undefined);
          return (
            <div key={entry.batchId} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">{b ? describe(b) : 'Deleted batch'}</span>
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
