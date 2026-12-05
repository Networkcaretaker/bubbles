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
import { toPositiveWholeNumber } from '../../functions/shared_functions';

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

interface LineRow {
  itemId: string;
  size: ItemSize | '';
  quantity: string;
}

interface LinesFormProps extends SectionFormProps<ItemSetLine[]> {
  category: ItemCategory;
  items: CatalogItem[];
}

// The size to fill in when an item is chosen: its first size (sizes are kept in the standard order), or none when it has no sizes
const firstSize = (item: CatalogItem | undefined): ItemSize | '' => item?.sizes[0] ?? '';

export function ItemSetLinesForm({ initial, category, items, onSubmit, onCancel, submitting }: LinesFormProps) {
  const [rows, setRows] = useState<LineRow[]>(
    initial.length ? initial.map((line) => ({ itemId: line.itemId, size: line.size ?? '', quantity: String(line.quantity) })) : [{ itemId: '', size: '', quantity: '1' }],
  );
  // Items from the set's category, unless asked for all (e.g. a uniform set with an accessory)
  const [allCategories, setAllCategories] = useState(() => initial.some((line) => items.find((item) => item.id === line.itemId)?.category !== category));
  const [error, setError] = useState<string>();

  const itemById = new Map(items.map((item) => [item.id, item]));
  // Active items, plus any already on a row so it still shows
  const options = items
    .filter((item) => rows.some((row) => row.itemId === item.id) || (item.status === 'active' && (allCategories || item.category === category)))
    .map((item) => ({
      value: item.id,
      label: `${item.name}${allCategories && item.category !== category ? ` (${itemCategoryLabel(item.category)})` : ''}${item.status === 'inactive' ? ' (inactive)' : ''}`,
    }));

  const update = (index: number, changes: Partial<LineRow>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const lines: ItemSetLine[] = [];
    for (const row of rows) {
      if (!row.itemId && !row.size && (row.quantity === '' || row.quantity === '1')) continue; // An empty row is left out
      const item = itemById.get(row.itemId);
      if (!item) return setError('Choose an item on each line, or remove the line.');
      if (item.sizes.length > 0 && !row.size) return setError(`Choose a size for ${item.name}.`);
      const quantity = toPositiveWholeNumber(row.quantity);
      if (!quantity) return setError(`Enter how many ${item.name} are in the set (1 or more).`);
      lines.push({ itemId: item.id, size: row.size || null, quantity });
    }
    setError(undefined);
    await onSubmit(lines);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {options.length === 0 && (
        <p className="text-sm text-muted-300">
          No active {itemCategoryLabel(category)} items yet. Add them under Setup → Items, or show items from all categories.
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
            <IconButton icon={Trash2} label="Remove item" onClick={() => setRows(rows.filter((_, i) => i !== index))} />
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" icon={Plus} onClick={() => setRows([...rows, { itemId: '', size: '', quantity: '1' }])}>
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
