import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CatalogItem, ItemCategory, ItemSize } from '../../types/item_interface';
import type { ItemSet, ItemSetLine, ItemSetStatus } from '../../types/item_set_interface';
import { CheckChip, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS, itemCategoryLabel, itemSizeLabel } from '../../functions/catalog_functions';
import { EMPTY_SET_ROW, firstSize, fromSetRows, toSetRows } from '../../functions/item_set_functions';
import type { SetLineRow } from '../../functions/item_set_functions';

// ---------- Details: name, category and status (also used to add a set) ----------

export type ItemSetDetailsValues = Pick<ItemSet, 'name' | 'category' | 'status'>;

export function ItemSetDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<ItemSetDetailsValues>) {
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState<ItemCategory>(initial.category);
  const [status, setStatus] = useState<ItemSetStatus>(initial.status);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Enter a name, e.g. Superking Linen Set');
      return;
    }
    await onSubmit({ name: name.trim(), category, status });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={nameError}>
        <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} placeholder="e.g. Superking Linen Set" />
      </Field>
      <FieldRow>
        <Field label="Category" hint="The set's items are chosen from this category">
          <Select options={ITEM_CATEGORY_OPTIONS} value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)} />
        </Field>
        <Field label="Status" hint="Inactive sets are kept but not offered">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as ItemSetStatus)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Items: item + size + how many ----------

// The item rows, shared with each batch of a batch set (views/batch-sets). Items come from `category` unless all are
// shown; null = no set category (all items, each labelled with its category). Inactive items only show when on a row.
export function SetLineRows({ rows, onChange, items, category, allCategories }: {
  rows: SetLineRow[];
  onChange: (rows: SetLineRow[]) => void;
  items: CatalogItem[];
  category: ItemCategory | null;
  allCategories: boolean;
}) {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const anyCategory = allCategories || category === null;
  const options = items
    .filter((item) => rows.some((row) => row.itemId === item.id) || (item.status === 'active' && (anyCategory || item.category === category)))
    .map((item) => ({
      value: item.id,
      label: `${item.name}${anyCategory && item.category !== category ? ` (${itemCategoryLabel(item.category)})` : ''}${item.status === 'inactive' ? ' (inactive)' : ''}`,
    }));
  const update = (index: number, changes: Partial<SetLineRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  return (
    <>
      {options.length === 0 && (
        <p className="text-sm text-muted-300">
          No active {category ? itemCategoryLabel(category) : ''} items yet. Add them under Setup → Items{category ? ', or show items from all categories' : ''}.
        </p>
      )}
      {rows.map((row, index) => {
        const item = itemById.get(row.itemId);
        const sizes = item?.sizes ?? [];
        return (
          // Phones: item on its own line, size + amount underneath. Wider screens: one line.
          <div key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <Select
              className="min-w-0 basis-full sm:basis-0 sm:flex-[2]"
              placeholder="Choose an item…"
              options={options}
              value={row.itemId}
              onChange={(e) => {
                const chosen = itemById.get(e.target.value);
                const keep = row.size && chosen?.sizes.includes(row.size as ItemSize);
                update(index, { itemId: e.target.value, size: keep ? row.size : firstSize(chosen) });
              }}
              aria-label="Item"
            />
            <Select
              className="min-w-0 flex-1 sm:!w-36 sm:flex-none"
              placeholder={item && sizes.length === 0 ? 'No sizes' : 'Size…'}
              options={sizes.map((size) => ({ value: size, label: itemSizeLabel(size) }))}
              value={row.size}
              onChange={(e) => update(index, { size: e.target.value as ItemSize })}
              disabled={sizes.length === 0}
              aria-label="Size"
            />
            <Input
              className="min-w-0 flex-1 sm:!w-20 sm:flex-none"
              inputMode="numeric"
              placeholder="How many"
              value={row.quantity}
              onChange={(e) => update(index, { quantity: e.target.value })}
              aria-label="How many"
            />
            <IconButton icon={Trash2} label="Remove item" onClick={() => onChange(rows.filter((_, i) => i !== index))} />
          </div>
        );
      })}
    </>
  );
}

interface LinesFormProps extends SectionFormProps<ItemSetLine[]> {
  category: ItemCategory;
  items: CatalogItem[];
}

export function ItemSetLinesForm({ initial, category, items, onSubmit, onCancel, submitting }: LinesFormProps) {
  const [rows, setRows] = useState<SetLineRow[]>(() => toSetRows(initial));
  // Items from the set's category, unless asked for all (e.g. a uniform set with an accessory)
  const [allCategories, setAllCategories] = useState(() => initial.some((line) => items.find((item) => item.id === line.itemId)?.category !== category));
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const lines = fromSetRows(rows, new Map(items.map((item) => [item.id, item])));
    if (typeof lines === 'string') return setError(lines);
    setError(undefined);
    await onSubmit(lines);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <SetLineRows rows={rows} onChange={setRows} items={items} category={category} allCategories={allCategories} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" icon={Plus} onClick={() => setRows([...rows, { ...EMPTY_SET_ROW }])}>
          Add item
        </Button>
        <CheckChip checked={allCategories} onChange={() => setAllCategories(!allCategories)}>
          Show items from all categories
        </CheckChip>
      </div>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
