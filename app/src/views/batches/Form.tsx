import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { BatchChargeBy, BatchColour, BatchItemLine, BatchService, BatchStatus, SubBatchReason } from '../../types/batch_interface';
import type { CatalogItem, ItemSize } from '../../types/item_interface';
import type { ItemSet } from '../../types/item_set_interface';
import { setToBatchLines } from '../../functions/item_set_functions';
import type { PricingUnit, Service } from '../../types/service_interface';
import { CheckChip, Choice, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { toggleIn } from '../../functions/shared_functions';
import type { SectionFormProps } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { numberToText, plural, toPositiveNumber, toPositiveWholeNumber, toWholeNumber } from '../../functions/shared_functions';
import { itemSizeLabel, pricingUnitLabel, WASH_OR_VENDOR_HINT, offersBothKinds, toggleLineService } from '../../functions/catalog_functions';
import {
  BATCH_COLOUR_OPTIONS,
  BATCH_NAME_SUGGESTIONS,
  BATCH_SERVICE_UNITS,
  BATCH_STATUS_OPTIONS,
  CHARGE_BY_OPTIONS,
  SUB_BATCH_REASON_OPTIONS,
  batchUnitFor,
  groupItemLines,
  itemLineLabel,
  itemLineName,
  lineServiceIdsFor,
  loadServiceIdsFor,
  splitDefaultServices,
  subBatchReasonLabel,
} from '../../functions/batch_functions';
import type { LineMove } from '../../functions/batch_functions';


// ---------- Details: name, bags, colour, tag (new batch and edit) ----------

export interface BatchDetailsValues {
  name: string;
  bagNumbers: number[];
  colour: BatchColour | null;
  tag: string;
}

export function BatchDetailsForm({
  initial,
  onSubmit,
  onCancel,
  submitting,
  submitLabel,
  bagsCount,
  bagName,
}: SectionFormProps<BatchDetailsValues> & { bagsCount?: number | null; bagName: string }) {
  const [name, setName] = useState(initial.name);
  const [bagNumbers, setBagNumbers] = useState(initial.bagNumbers);
  const [colour, setColour] = useState(initial.colour ?? '');
  const [tag, setTag] = useState(initial.tag);
  const [nameError, setNameError] = useState<string>();
  const listId = useId();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Give the batch a name, e.g. Master Bedroom');
      return;
    }
    await onSubmit({ name: name.trim(), bagNumbers: [...bagNumbers].sort((a, b) => a - b), colour: (colour || null) as BatchColour | null, tag: tag.trim() });
  };

  const bags = Array.from({ length: bagsCount ?? 0 }, (_, index) => index + 1);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={nameError} hint="Pick a suggestion or type your own">
          <Input value={name} onChange={(e) => setName(e.target.value)} list={listId} aria-invalid={Boolean(nameError)} autoFocus={!initial.name} />
          <datalist id={listId}>
            {BATCH_NAME_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </Field>
        <Field label="Colour">
          <Select placeholder="Not set" options={BATCH_COLOUR_OPTIONS} value={colour} onChange={(e) => setColour(e.target.value)} />
        </Field>
      </FieldRow>
      {bags.length > 0 && (
        <fieldset>
          <legend className="mb-1 block text-xs font-medium text-accent-400">Came from bags</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bags.map((bag) => (
              <CheckChip key={bag} checked={bagNumbers.includes(bag)} onChange={() => setBagNumbers(toggleIn(bagNumbers, bag))}>
                {bagName} {bag}/{bagsCount}
              </CheckChip>
            ))}
          </div>
        </fieldset>
      )}
      <Field label="Net / tag number" hint="When it shares a machine with other batches">
        <Input value={tag} onChange={(e) => setTag(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Status ----------

export function BatchStatusForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<BatchStatus>) {
  const [status, setStatus] = useState(initial);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(status);
      }}
      noValidate
      className="space-y-3"
    >
      <Field label="Status" hint="When every batch is Ready, the work order becomes Ready">
        {/* At vendor is set by Send to vendor, which records what went (James, 2026-12-14) */}
        <Select options={BATCH_STATUS_OPTIONS.filter((option) => option.value !== 'at-vendor' || initial === 'at-vendor')} value={status} onChange={(e) => setStatus(e.target.value as BatchStatus)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Moving items: split off into a new sub-batch, or return to the main batch ----------

export interface MoveItemsValues {
  reason: SubBatchReason;
  name: string;
  moves: LineMove[];
}

interface MoveItemsFormProps {
  mode: 'split' | 'return';
  lines: BatchItemLine[];
  items: Map<string, Pick<CatalogItem, 'name'>>;
  onSubmit: (values: MoveItemsValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  returnTo?: string; // "B1 Master Bedroom", for the return button
}

export function MoveItemsForm({ mode, lines, items, onSubmit, onCancel, submitting, returnTo }: MoveItemsFormProps) {
  const [reason, setReason] = useState<SubBatchReason>('stain-treatment');
  const [name, setName] = useState(subBatchReasonLabel('stain-treatment'));
  const [nameEdited, setNameEdited] = useState(false);
  // How many of each line to move: none to split off, everything to return
  const [counts, setCounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((line) => [line.id, mode === 'return' ? String(line.quantity) : ''])),
  );
  const [error, setError] = useState<string>();

  const moves: LineMove[] = lines.map((line) => ({ lineId: line.id, quantity: toWholeNumber(counts[line.id] ?? '') ?? 0 }));
  const total = moves.reduce((sum, move) => sum + move.quantity, 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const tooMany = lines.find((line) => (moves.find((m) => m.lineId === line.id)?.quantity ?? 0) > line.quantity);
    if (tooMany) return setError(`There are only ${tooMany.quantity} of ${itemLineName(tooMany, items)}.`);
    if (total === 0) return setError(mode === 'split' ? 'Enter how many of each item to split off.' : 'Enter how many to return.');
    setError(undefined);
    await onSubmit({ reason, name: name.trim() || subBatchReasonLabel(reason), moves: moves.filter((move) => move.quantity > 0) });
  };

  const setAll = (all: boolean) => setCounts(Object.fromEntries(lines.map((line) => [line.id, all ? String(line.quantity) : ''])));

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {mode === 'split' && (
        <FieldRow>
          <Field label="Reason">
            <Select
              options={SUB_BATCH_REASON_OPTIONS}
              value={reason}
              onChange={(e) => {
                const next = e.target.value as SubBatchReason;
                setReason(next);
                if (!nameEdited) setName(subBatchReasonLabel(next)); // The name follows the reason until it's typed
              }}
            />
          </Field>
          <Field label="Name">
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameEdited(true);
              }}
            />
          </Field>
        </FieldRow>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-accent-400">{mode === 'split' ? 'How many to split off' : 'How many to return'}</p>
          <div className="flex gap-3 text-xs">
            <button type="button" className="text-accent-300 hover:text-white" onClick={() => setAll(true)}>
              All
            </button>
            <button type="button" className="text-accent-300 hover:text-white" onClick={() => setAll(false)}>
              None
            </button>
          </div>
        </div>
        {groupItemLines(lines).map(({ group, lines: groupLines }) => (
          <div key={group || '(none)'} className="space-y-1">
            {group && <p className="text-xs font-bold uppercase tracking-wide text-accent-300">{group}</p>}
            {groupLines.map((line) => (
              <label key={line.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{itemLineLabel(line, items)}</span>
                <Input
                  type="number"
                  min={0}
                  max={line.quantity}
                  inputMode="numeric"
                  className="!w-20 text-right"
                  value={counts[line.id] ?? ''}
                  placeholder="0"
                  onChange={(e) => setCounts({ ...counts, [line.id]: e.target.value })}
                  aria-label={`How many ${itemLineLabel(line, items)}`}
                />
                <span className="w-12 shrink-0 text-muted-300">of {line.quantity}</span>
              </label>
            ))}
          </div>
        ))}
        {error && <p className="text-xs text-danger-300">{error}</p>}
      </div>

      <FormActions
        onCancel={onCancel}
        submitting={submitting}
        submitLabel={
          mode === 'split'
            ? `Split off ${plural(total, 'item')}`
            : `Return ${plural(total, 'item')}${returnTo ? ` to ${returnTo}` : ''}`
        }
      />
    </form>
  );
}

// ---------- Size and charging: loads, weight, charge by, extra batch services ----------

export interface SizeValues {
  loads: number | null;
  weightKg: number | null;
  chargeBy: BatchChargeBy;
  extraServices: BatchService[];
}

// The batch's in-the-load services come from its item lines (Phase 8b); here staff enter the size, choose how those
// are charged, and add any extra service the items don't bring (e.g. a per-batch charge)
export function SizeForm({ initial, onSubmit, onCancel, submitting, services }: SectionFormProps<SizeValues> & { services: Service[] }) {
  const [loads, setLoads] = useState(numberToText(initial.loads));
  const [weight, setWeight] = useState(numberToText(initial.weightKg));
  const [chargeBy, setChargeBy] = useState<BatchChargeBy>(initial.chargeBy);
  const [rows, setRows] = useState(initial.extraServices);
  const [errors, setErrors] = useState<{ loads?: string; weight?: string; services?: string }>({});

  // Active services, plus any inactive ones already on the batch
  const choosable = services.filter((service) => service.status !== 'inactive' || rows.some((row) => row.serviceId === service.id));
  const unitOptions = BATCH_SERVICE_UNITS.map((unit) => ({ value: unit, label: pricingUnitLabel(unit) }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    const loadsValue = toPositiveWholeNumber(loads);
    const weightValue = toPositiveNumber(weight);
    if (loads.trim() && loadsValue === null) next.loads = 'Enter a whole number of loads';
    if (weight.trim() && weightValue === null) next.weight = 'Enter the weight in kg';
    const chosen = rows.filter((row) => row.serviceId);
    if (new Set(chosen.map((row) => row.serviceId)).size !== chosen.length) next.services = 'Each service only once';
    setErrors(next);
    if (Object.keys(next).length) return;
    await onSubmit({ loads: loadsValue, weightKg: weightValue, chargeBy, extraServices: chosen });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Loads" error={errors.loads} hint="For charging by load and choosing machines">
          <Input type="number" min={1} inputMode="numeric" value={loads} onChange={(e) => setLoads(e.target.value)} aria-invalid={Boolean(errors.loads)} />
        </Field>
        <Field label="Weight (kg)" error={errors.weight} hint="For charging by weight">
          <Input type="number" min={0} step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} aria-invalid={Boolean(errors.weight)} />
        </Field>
      </FieldRow>

      <Choice label="Charge in-the-load services" options={CHARGE_BY_OPTIONS} value={chargeBy} onChange={setChargeBy} hint={CHARGE_BY_OPTIONS.find((o) => o.value === chargeBy)?.hint} />

      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Extra batch services (added by hand, not from the items)</p>
        {rows.length === 0 && <p className="text-xs text-muted-300">None. Most batches don't need any: their services come from the items.</p>}
        {rows.map((row, index) => (
          <div key={index} className="flex items-center gap-2">
            <Select
              className="min-w-0 flex-[2]"
              placeholder="Choose a service…"
              options={choosable.map((service) => ({ value: service.id, label: service.name }))}
              value={row.serviceId}
              onChange={(e) => {
                const service = services.find((s) => s.id === e.target.value);
                const unit: PricingUnit = batchUnitFor(service) ?? row.unit;
                setRows(rows.map((r, i) => (i === index ? { serviceId: e.target.value, unit } : r)));
              }}
              aria-label="Service"
            />
            <Select
              className="min-w-0 flex-1"
              options={unitOptions}
              value={row.unit}
              onChange={(e) => setRows(rows.map((r, i) => (i === index ? { ...r, unit: e.target.value as PricingUnit } : r)))}
              aria-label="Charged"
            />
            <IconButton icon={Trash2} label="Remove service" onClick={() => setRows(rows.filter((_, i) => i !== index))} />
          </div>
        ))}
        {errors.services && <p className="text-xs text-danger-300">{errors.services}</p>}
        <Button variant="secondary" onClick={() => setRows([...rows, { serviceId: '', unit: 'per_batch' }])}>
          <Plus className="h-4 w-4" /> Add extra service
        </Button>
      </div>

      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Item line: item, size, quantity, group, description, per-item services ----------

export type ItemLineValues = Omit<BatchItemLine, 'id'>;

interface ItemLineFormProps {
  initial: Omit<BatchItemLine, 'id'> | null; // null = a new line
  onSubmit: (values: ItemLineValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  submitLabel?: string;
  items: CatalogItem[];
  services: Service[];
  groups: string[]; // Group labels already used in the batch
}

export function ItemLineForm({ initial, onSubmit, onCancel, submitting, submitLabel, items, services, groups }: ItemLineFormProps) {
  const isNew = initial === null;
  const [itemId, setItemId] = useState(initial?.itemId ?? '');
  const [size, setSize] = useState<string>(initial?.size ?? '');
  // A new line starts at 1 (James, 2026-12-05: quicker for single items)
  const [quantity, setQuantity] = useState(initial ? numberToText(initial.quantity) : '1');
  const [group, setGroup] = useState(initial?.group ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [serviceIds, setServiceIds] = useState<string[]>(initial?.serviceIds ?? []);
  const [loadServiceIds, setLoadServiceIds] = useState<string[]>(initial?.loadServiceIds ?? []);
  const [errors, setErrors] = useState<{ item?: string; quantity?: string }>({});
  const groupListId = useId();

  const item = items.find((i) => i.id === itemId);
  const sizes = item?.sizes ?? [];

  // Active items, plus the line's own item if it has since been set to inactive
  const choosableItems = items.filter((i) => i.status !== 'inactive' || i.id === initial?.itemId);
  // Per-item services: the ones the item lists per item (Phase 8a), plus any already ticked
  const offered = lineServiceIdsFor(item);
  const lineServices = services.filter((service) => serviceIds.includes(service.id) || (service.status !== 'inactive' && offered.includes(service.id)));
  // In-the-load services (Phase 8b): the ones the item lists per load / kg, plus any already ticked
  const offeredInLoad = loadServiceIdsFor(item);
  const loadServices = services.filter((service) => loadServiceIds.includes(service.id) || (service.status !== 'inactive' && offeredInLoad.includes(service.id)));

  const toggleService = (list: 'serviceIds' | 'loadServiceIds', id: string) => {
    const chosen = toggleLineService({ serviceIds, loadServiceIds }, list, id, services);
    setServiceIds(chosen.serviceIds);
    setLoadServiceIds(chosen.loadServiceIds);
  };

  const chooseItem = (id: string) => {
    setItemId(id);
    const chosen = items.find((i) => i.id === id);
    // The item's first size (sizes are kept in the standard order), James 2026-12-05
    setSize(chosen?.sizes[0] ?? '');
    // A new line starts with the item's usual services, split by how the item says they're charged
    if (isNew) {
      const usual = splitDefaultServices(chosen);
      setServiceIds(usual.lineServiceIds);
      setLoadServiceIds(usual.loadServiceIds);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    const count = toPositiveWholeNumber(quantity);
    if (!item) next.item = 'Choose an item';
    if (count === null) next.quantity = 'How many?';
    setErrors(next);
    if (Object.keys(next).length || !item || count === null) return;
    await onSubmit({
      itemId,
      size: (size || null) as ItemSize | null,
      quantity: count,
      group: group.trim(),
      description: description.trim(),
      serviceIds,
      loadServiceIds,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Item" required error={errors.item}>
          <Select
            placeholder="Choose an item…"
            options={choosableItems.map((i) => ({ value: i.id, label: i.name }))}
            value={itemId}
            onChange={(e) => chooseItem(e.target.value)}
            aria-invalid={Boolean(errors.item)}
          />
        </Field>
        <Field label="Size">
          <Select
            placeholder={sizes.length ? 'Not set' : 'No sizes'}
            options={sizes.map((s) => ({ value: s, label: itemSizeLabel(s) }))}
            value={size}
            onChange={(e) => setSize(e.target.value)}
            disabled={sizes.length === 0}
          />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Quantity" required error={errors.quantity}>
          <Input type="number" min={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={Boolean(errors.quantity)} />
        </Field>
        <Field label="Group" hint="Optional, e.g. the room: Master Bedroom">
          <Input value={group} onChange={(e) => setGroup(e.target.value)} list={groupListId} />
          <datalist id={groupListId}>
            {[...new Set([...groups, ...BATCH_NAME_SUGGESTIONS])].map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>
      </FieldRow>
      <Field label="Description" hint="Optional, e.g. Blue silk, pearl buttons">
        <Input value={description} onChange={(e) => setDescription(e.target.value)} autoComplete="off" />
      </Field>
      {loadServices.length > 0 && (
        <fieldset>
          <legend className="mb-1 block text-xs font-medium text-accent-400">In the load (charged on the batch)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {loadServices.map((service) => (
              <CheckChip key={service.id} checked={loadServiceIds.includes(service.id)} onChange={() => toggleService('loadServiceIds', service.id)}>
                {service.name}
              </CheckChip>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-1 block text-xs font-medium text-accent-400">Per-item services</legend>
        {lineServices.length === 0 ? (
          <p className="text-xs text-muted-300">
            {item ? `${item.name} has no per-item services. Add them on the item (Setup → Items).` : 'Choose an item to see its per-item services.'}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {lineServices.map((service) => (
              <CheckChip key={service.id} checked={serviceIds.includes(service.id)} onChange={() => toggleService('serviceIds', service.id)}>
                {service.name}
              </CheckChip>
            ))}
          </div>
        )}
        {offersBothKinds([...loadServices, ...lineServices]) && <p className="mt-1 text-xs text-muted-300">{WASH_OR_VENDOR_HINT}</p>}
      </fieldset>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Add a set: all of an item set's items at once (James, 2026-12-05) ----------

interface AddSetFormProps {
  sets: ItemSet[];
  items: CatalogItem[];
  groups: string[]; // Group labels already used in the batch
  onSubmit: (lines: ItemLineValues[]) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Choose a set and how many; each of its items becomes a line with its size, amount × how many, the item's usual
// services, and the set's name as the group (which can be changed, e.g. to the room)
export function AddSetForm({ sets, items, groups, onSubmit, onCancel, submitting }: AddSetFormProps) {
  const [setId, setSetId] = useState('');
  const [count, setCount] = useState('1');
  const [group, setGroup] = useState('');
  const [errors, setErrors] = useState<{ set?: string; count?: string }>({});
  const groupListId = useId();

  const itemById = new Map(items.map((item) => [item.id, item]));
  const choosable = sets.filter((entry) => entry.status === 'active' && entry.lines.length > 0);
  const chosen = sets.find((entry) => entry.id === setId);
  const howMany = toPositiveWholeNumber(count);

  const chooseSet = (id: string) => {
    const next = sets.find((entry) => entry.id === id);
    // The group follows the set's name until it's changed by hand
    if (!group.trim() || group === chosen?.name) setGroup(next?.name ?? '');
    setSetId(id);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!chosen) next.set = 'Choose a set';
    if (howMany === null) next.count = 'How many sets?';
    setErrors(next);
    if (!chosen || howMany === null) return;
    const { lines } = setToBatchLines(chosen, itemById, group, howMany);
    if (lines.length === 0) {
      setErrors({ set: 'None of this set’s items exist any more. Check the set under Setup → Item Sets.' });
      return;
    }
    await onSubmit(lines);
  };

  const preview = chosen ? setToBatchLines(chosen, itemById, group, howMany ?? 1) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {choosable.length === 0 && <p className="text-sm text-muted-300">No active item sets with items yet. Add them under Setup → Item Sets.</p>}
      <FieldRow>
        <Field label="Set" required error={errors.set}>
          <Select
            placeholder="Choose a set…"
            options={choosable.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={setId}
            onChange={(e) => chooseSet(e.target.value)}
            aria-invalid={Boolean(errors.set)}
          />
        </Field>
        <Field label="How many sets" required error={errors.count}>
          <Input type="number" min={1} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} aria-invalid={Boolean(errors.count)} />
        </Field>
      </FieldRow>
      <Field label="Group" hint="The set's name to start with; change it to the room if you like">
        <Input value={group} onChange={(e) => setGroup(e.target.value)} list={groupListId} />
        <datalist id={groupListId}>
          {[...new Set([...groups, ...BATCH_NAME_SUGGESTIONS])].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </Field>
      {preview && (
        <div className="space-y-1 text-sm">
          <p className="text-xs font-medium text-accent-400">Adds {plural(preview.lines.length, 'line')}, with each item’s usual services</p>
          {preview.lines.map((line, index) => (
            <p key={index} className="border-l-2 border-accent-400 pl-3">
              <span className="font-bold">{itemLineName(line, itemById)}</span> <span className="text-accent-300">× {line.quantity}</span>
            </p>
          ))}
          {preview.missing > 0 && <p className="text-warning-300">{plural(preview.missing, 'item')} in the set no longer exist and will be left out.</p>}
        </div>
      )}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={preview ? `Add ${plural(preview.lines.length, 'line')}` : 'Add set'} />
    </form>
  );
}
