import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { WashProgram, WashProgramProduct, WashProgramStatus } from '../../types/wash_program_interface';
import type { Product } from '../../types/product_interface';
import type { ItemCategory } from '../../types/item_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS } from '../../functions/catalog_functions';
import { toPositiveNumber } from '../../functions/equipment_functions';

interface SectionFormProps<Values> {
  initial: Values;
  onSubmit: (values: Values) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

const toText = (value: number | null) => (value === null || value === undefined ? '' : String(value));

// Whole number 0 or more (0 °C is unusual but allowed), or null when empty / not valid
function toWholeNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const number = Number(value.replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
}

// ---------- Details: name, status, temperature, cycle, spin, minutes (also used to add and copy) ----------

export type WashProgramDetailsValues = Pick<WashProgram, 'name' | 'status' | 'temperature' | 'cycle' | 'spin' | 'minutes'>;

export function WashProgramDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<WashProgramDetailsValues>) {
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState<WashProgramStatus>(initial.status);
  const [cycle, setCycle] = useState(initial.cycle);
  const [temperature, setTemperature] = useState(toText(initial.temperature));
  const [spin, setSpin] = useState(toText(initial.spin));
  const [minutes, setMinutes] = useState(toText(initial.minutes));
  const [errors, setErrors] = useState<{ name?: string; temperature?: string; spin?: string; minutes?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const values: WashProgramDetailsValues = {
      name: name.trim(),
      status,
      cycle: cycle.trim(),
      temperature: toWholeNumber(temperature),
      spin: toPositiveNumber(spin) === null ? null : Math.round(toPositiveNumber(spin)!),
      minutes: toPositiveNumber(minutes) === null ? null : Math.round(toPositiveNumber(minutes)!),
    };
    const next: typeof errors = {};
    if (!values.name) next.name = 'Enter a name, e.g. White linen 60°';
    if (temperature.trim() && (values.temperature === null || values.temperature > 95)) next.temperature = 'Enter °C from 0 to 95, or leave it empty';
    if (spin.trim() && values.spin === null) next.spin = 'Enter rpm above 0, or leave it empty';
    if (minutes.trim() && values.minutes === null) next.minutes = 'Enter minutes above 0, or leave it empty';
    setErrors(next);
    if (Object.keys(next).length) return;
    await onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
        </Field>
        <Field label="Status" hint="Inactive programs are kept but not suggested">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as WashProgramStatus)} />
        </Field>
      </FieldRow>
      <Field label="Cycle" hint="What to set on the machine, in words">
        <Input placeholder="e.g. Cotton, heavy soil" value={cycle} onChange={(e) => setCycle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Temp (°C)" error={errors.temperature}>
          <Input inputMode="numeric" value={temperature} onChange={(e) => setTemperature(e.target.value)} aria-invalid={Boolean(errors.temperature)} />
        </Field>
        <Field label="Spin (rpm)" error={errors.spin}>
          <Input inputMode="numeric" value={spin} onChange={(e) => setSpin(e.target.value)} aria-invalid={Boolean(errors.spin)} />
        </Field>
        <Field label="Minutes" error={errors.minutes}>
          <Input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-invalid={Boolean(errors.minutes)} />
        </Field>
      </div>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Products: product + optional amount ----------

interface ProductsFormProps extends SectionFormProps<WashProgramProduct[]> {
  products: Product[];
}

export function WashProgramProductsForm({ initial, products, onSubmit, onCancel, submitting }: ProductsFormProps) {
  const [rows, setRows] = useState<WashProgramProduct[]>(initial);
  const [error, setError] = useState<string>();

  // Active products, plus any inactive one already in this program so it still shows
  const options = products
    .filter((product) => product.status === 'active' || initial.some((row) => row.productId === product.id))
    .map((product) => ({ value: product.id, label: product.status === 'active' ? product.name : `${product.name} (inactive)` }));

  const update = (index: number, changes: Partial<WashProgramProduct>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (rows.some((row) => !row.productId)) {
      setError('Choose a product on every row, or remove the row');
      return;
    }
    const ids = rows.map((row) => row.productId);
    if (new Set(ids).size !== ids.length) {
      setError('Each product can only be listed once');
      return;
    }
    setError(undefined);
    await onSubmit(rows.map((row) => ({ productId: row.productId, amount: row.amount.trim() })));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No products yet.</p>}
      {options.length === 0 && <p className="text-sm text-muted-300">Add products under Setup → Products first.</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex items-end gap-2">
          <Field label="Product" className="flex-1">
            <Select placeholder="Choose…" options={options} value={row.productId} onChange={(e) => update(index, { productId: e.target.value })} />
          </Field>
          <Field label="Amount" className="w-32">
            <Input placeholder="e.g. 50 ml" value={row.amount} onChange={(e) => update(index, { amount: e.target.value })} />
          </Field>
          <IconButton icon={Trash2} label="Remove product" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
        </div>
      ))}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, { productId: '', amount: '' }])} disabled={options.length === 0}>
        Add product
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Default for: item categories ----------

interface DefaultsFormProps extends SectionFormProps<ItemCategory[]> {
  taken: Map<ItemCategory, WashProgram>; // Categories that already have another default program
}

export function WashProgramDefaultsForm({ initial, taken, onSubmit, onCancel, submitting }: DefaultsFormProps) {
  const [selected, setSelected] = useState<ItemCategory[]>(initial);

  const toggle = (category: ItemCategory) =>
    setSelected((current) => (current.includes(category) ? current.filter((c) => c !== category) : [...current, category]));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // Keep the categories in the same order as the list
    await onSubmit(ITEM_CATEGORY_OPTIONS.map((option) => option.value).filter((value) => selected.includes(value)));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {ITEM_CATEGORY_OPTIONS.map((option) => {
          const other = taken.get(option.value);
          return (
            <label
              key={option.value}
              className={`flex items-center gap-2 rounded-md border border-accent-500/50 bg-brand-800/50 px-3 py-2 text-sm text-accent-50 ${
                other ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
                disabled={Boolean(other)}
                className="h-4 w-4 accent-accent-500"
              />
              <span className="min-w-0">
                {option.label}
                {other && <span className="block truncate text-xs text-muted-300">Default: {other.name}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
