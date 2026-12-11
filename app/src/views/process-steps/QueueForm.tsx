import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Batch, BatchQueue } from '../../types/batch_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { AmountRows } from '../products/AmountRows';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { itemHooks } from '../../hooks/catalogHooks';
import { clientJobHooks } from '../../hooks/clientHooks';
import { pinnedFirst, programLabel } from '../../functions/equipment_functions';
import { mainCategory, suggestRecipe } from '../../functions/process_step_functions';
import { amountsForLoads, fromAmountRows, toAmountRows } from '../../functions/washing_functions';
import type { AmountRow } from '../../functions/washing_functions';
import { QUEUE_STATUS, itemCount, machineQueue } from '../../functions/batch_functions';
import type { QueueKind } from '../../functions/batch_functions';
import { plural, toPositiveWholeNumber } from '../../functions/shared_functions';

export type QueueFormValues = Omit<BatchQueue, 'queuedAt' | 'queuedBy'>;

const IRON_TYPES: string[] = ['roller-iron', 'hand-iron'];
const MACHINE_WORD = { wash: 'washer', dry: 'dryer', iron: 'iron' } as const;

// Admin → a batch → History → Add to queue (James, 2026-12-11): the Laundry app's queue steps (QueueSteps.tsx) as one
// form. Wash: machine (washers in service, with how many are queued), cycle (the machine's own programs, pinned first),
// loads (the batch's, else 1), wash recipe (the one suggested for the batch's items first) and products (the recipe's
// per-load amounts × loads until changed by hand). Dry: machine, cycle and loads. Iron: iron and program (the batch
// keeps its loads). Saved with the same code as the Laundry app; Start wash (dry, ironing) later uses what's saved.
export function QueueForm({
  batch,
  kind,
  onSubmit,
  onCancel,
  submitting,
}: {
  batch: Batch;
  kind: QueueKind;
  onSubmit: (values: QueueFormValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}) {
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: recipes = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const { data: clientJob } = clientJobHooks.useOne(batch.clientJobId);
  const { data: queued = [] } = batchHooks.useWithStatus(QUEUE_STATUS[kind]);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);
  const machines = equipment
    .filter(
      (machine) =>
        (kind === 'iron' ? IRON_TYPES.includes(machine.type) : machine.type === (kind === 'dry' ? 'dryer' : 'washer')) &&
        machine.status !== 'out-of-service',
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const suggested = kind === 'wash' ? suggestRecipe(mainCategory(batch.itemLines ?? [], itemById), recipes, clientJob) : undefined;

  const [equipmentId, setEquipmentId] = useState('');
  const [machineProgram, setMachineProgram] = useState('');
  const [loadsText, setLoadsText] = useState(String(batch.loads && batch.loads > 0 ? batch.loads : 1));
  const [recipeChoice, setRecipeChoice] = useState<string | null>(null); // null = the suggested one; '' = no recipe
  const [rows, setRows] = useState<AmountRow[]>([]);
  const [productsEdited, setProductsEdited] = useState(false);
  const [error, setError] = useState<string>();

  const machine = machines.find((entry) => entry.id === equipmentId);
  const recipeId = recipeChoice ?? suggested?.id ?? '';
  const recipe = recipes.find((entry) => entry.id === recipeId);
  const loads = toPositiveWholeNumber(loadsText) ?? 1;
  // The recipe's per-load amounts × the loads, until the products are changed by hand
  const shownRows = !productsEdited && recipe ? toAmountRows(amountsForLoads(recipe.products ?? [], loads)) : productsEdited ? rows : [];
  const waiting = (id: string) => machineQueue(queued, id, kind).filter((entry) => entry.id !== batch.id);

  const machineOptions = machines.map((entry) => {
    const ahead = waiting(entry.id);
    const aheadLoads = ahead.reduce((total, other) => total + (other.queue?.loads ?? 1), 0);
    return {
      value: entry.id,
      label: `${entry.name} · ${ahead.length ? `${ahead.length} queued (${plural(aheadLoads, 'load')})` : 'nothing queued'}`,
    };
  });
  const programOptions = pinnedFirst(machine?.programs ?? []).map((program) => ({
    value: program.name,
    label: `${program.pinned ? '📌 ' : ''}${programLabel(program)}`,
  }));
  const recipeOptions = recipes
    .filter((entry) => entry.status !== 'inactive' || entry.id === recipeId)
    .sort((a, b) => Number(b.id === suggested?.id) - Number(a.id === suggested?.id) || a.name.localeCompare(b.name))
    .map((entry) => ({ value: entry.id, label: entry.id === suggested?.id ? `${entry.name} (suggested for these items)` : entry.name }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!machine) return setError(`Choose the ${MACHINE_WORD[kind]}.`);
    const count = kind === 'iron' ? (batch.loads && batch.loads > 0 ? batch.loads : 1) : toPositiveWholeNumber(loadsText);
    if (!count) return setError('Loads must be a whole number, 1 or more.');
    const checked = fromAmountRows(kind === 'wash' ? shownRows : [], productNames);
    if ('error' in checked) return setError(checked.error);
    setError(undefined);
    await onSubmit({
      kind,
      equipmentId: machine.id,
      machineProgram,
      washProgramId: kind === 'wash' ? (recipe?.id ?? null) : null,
      products: kind === 'wash' ? checked.entries.filter((entry) => (entry.amount ?? 0) > 0) : [],
      loads: count,
    });
  };

  const ahead = machine ? waiting(machine.id).length : 0;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field
          label={kind === 'iron' ? 'Iron' : 'Machine'}
          required
          hint={machines.length ? undefined : `No ${MACHINE_WORD[kind]}s in service. Add them in Setup → Machines.`}
        >
          <Select
            placeholder={`Choose a ${MACHINE_WORD[kind]}…`}
            options={machineOptions}
            value={equipmentId}
            onChange={(e) => {
              setEquipmentId(e.target.value);
              setMachineProgram(''); // Programs are the machine's own
            }}
          />
        </Field>
        <Field
          label={kind === 'iron' ? 'Program' : 'Cycle'}
          hint={machine && !programOptions.length ? `${machine.name} has no programs yet` : undefined}
        >
          <Select
            placeholder="Not set"
            options={programOptions}
            value={machineProgram}
            onChange={(e) => setMachineProgram(e.target.value)}
            disabled={!machine || !programOptions.length}
          />
        </Field>
      </FieldRow>

      {kind !== 'iron' && (
        <FieldRow>
          <Field
            label="Loads"
            required
            hint={[
              plural(itemCount(batch.itemLines ?? []), 'item'),
              machine?.capacityLoads ? `${machine.name} holds ${plural(machine.capacityLoads, 'load')}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            <Input type="number" min={1} inputMode="numeric" value={loadsText} onChange={(e) => setLoadsText(e.target.value)} />
          </Field>
          {kind === 'wash' ? (
            <Field label="Wash recipe">
              <Select
                placeholder="No recipe"
                options={recipeOptions}
                value={recipeId}
                onChange={(e) => {
                  setRecipeChoice(e.target.value);
                  setProductsEdited(false); // A newly chosen recipe fills the products in again
                }}
              />
            </Field>
          ) : (
            <div />
          )}
        </FieldRow>
      )}

      {kind === 'wash' && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-accent-400">Products</p>
          {recipe && !productsEdited && (
            <p className="text-xs text-muted-300">
              {recipe.name} for {plural(loads, 'load')} (per-load amounts × {loads}). Change them if needed.
            </p>
          )}
          <AmountRows
            rows={shownRows}
            onChange={(next) => {
              setRows(next);
              setProductsEdited(true);
            }}
            products={products}
          />
        </div>
      )}

      {machine && (
        <p className="text-sm text-accent-100">
          {ahead
            ? `${ahead} ${ahead === 1 ? 'batch' : 'batches'} ahead of it in ${machine.name}'s queue.`
            : `Nothing ahead of it: it's next on ${machine.name}.`}
        </p>
      )}
      {error && <p className="text-sm text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Add to queue" />
    </form>
  );
}
