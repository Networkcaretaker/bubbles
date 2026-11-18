import { useState } from 'react';
import type { FormEvent } from 'react';
import type { WashProgram, WashProgramProduct, WashProgramStatus } from '../../types/wash_program_interface';
import type { Product } from '../../types/product_interface';
import type { ItemCategory } from '../../types/item_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS } from '../../functions/catalog_functions';
import { fromAmountRows, toAmountRows } from '../../functions/washing_functions';
import type { AmountRow } from '../../functions/washing_functions';
import { AmountRows } from '../products/AmountRows';
import type { SectionFormProps } from '../../components/ui/Form';

// ---------- Details: name and status (also used to add and copy) ----------
// The machine settings (°C, spin, minutes) belong to each machine's own programs, not the recipe.

export type WashProgramDetailsValues = Pick<WashProgram, 'name' | 'status'>;

export function WashProgramDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<WashProgramDetailsValues>) {
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState<WashProgramStatus>(initial.status);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Enter a name, e.g. White linen');
      return;
    }
    await onSubmit({ name: name.trim(), status });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={nameError}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} />
        </Field>
        <Field label="Status" hint="Inactive recipes are kept but not suggested">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as WashProgramStatus)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Products: product + amount per load + unit ----------

interface ProductsFormProps extends SectionFormProps<WashProgramProduct[]> {
  products: Product[];
}

export function WashProgramProductsForm({ initial, products, onSubmit, onCancel, submitting }: ProductsFormProps) {
  const [rows, setRows] = useState<AmountRow[]>(toAmountRows(initial));
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = fromAmountRows(rows, new Map(products.map((product) => [product.id, product.name])));
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(undefined);
    await onSubmit(result.entries);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No products yet.</p>}
      <AmountRows rows={rows} onChange={setRows} products={products} amountLabel="per load" />
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Default for: item categories ----------

interface DefaultsFormProps extends SectionFormProps<ItemCategory[]> {
  taken: Map<ItemCategory, WashProgram>; // Categories that already have another default recipe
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
