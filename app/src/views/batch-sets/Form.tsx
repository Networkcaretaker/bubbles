import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { CatalogItem } from '../../types/item_interface';
import type { ItemSet } from '../../types/item_set_interface';
import type { BatchColour } from '../../types/batch_interface';
import type { BatchSet, BatchSetBatch, BatchSetStatus } from '../../types/batch_set_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { BATCH_COLOUR_OPTIONS } from '../../functions/batch_functions';
import { EMPTY_SET_ROW, fromSetRows, toSetRows } from '../../functions/item_set_functions';
import type { SetLineRow } from '../../functions/item_set_functions';
import { SetLineRows } from '../item-sets/Form';

// ---------- Details: name and status (also used to add a set) ----------

export type BatchSetDetailsValues = Pick<BatchSet, 'name' | 'status'>;

export function BatchSetDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<BatchSetDetailsValues>) {
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState<BatchSetStatus>(initial.status);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Enter a name, e.g. 5 cabin motor yacht');
      return;
    }
    await onSubmit({ name: name.trim(), status });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={nameError}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} placeholder="e.g. 5 cabin motor yacht" />
        </Field>
        <Field label="Status" hint="Inactive sets are kept but not offered">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as BatchSetStatus)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Batches: each with a name, an optional colour and its items ----------

interface BatchDraft {
  key: number;
  name: string;
  colour: BatchColour | '';
  rows: SetLineRow[];
}

interface BatchesFormProps extends SectionFormProps<BatchSetBatch[]> {
  items: CatalogItem[];
  itemSets: ItemSet[];
}

const emptyBatch = (key: number): BatchDraft => ({ key, name: '', colour: '', rows: [{ ...EMPTY_SET_ROW }] });

// In order: the first becomes the work order's next batch (e.g. B1), and so on. Each batch's items can be typed in or
// filled from an item set (its lines are copied; changing the item set later doesn't change this one).
export function BatchSetBatchesForm({ initial, items, itemSets, onSubmit, onCancel, submitting }: BatchesFormProps) {
  const [batches, setBatches] = useState<BatchDraft[]>(() =>
    initial.length ? initial.map((batch, index) => ({ key: index, name: batch.name, colour: batch.colour ?? '', rows: toSetRows(batch.lines) })) : [emptyBatch(0)],
  );
  const [nextKey, setNextKey] = useState(() => Math.max(initial.length, 1));
  const [error, setError] = useState<string>();

  const itemById = new Map(items.map((item) => [item.id, item]));
  const activeSets = itemSets.filter((set) => set.status === 'active' && set.lines.length > 0);

  const update = (key: number, changes: Partial<BatchDraft>) => setBatches((current) => current.map((batch) => (batch.key === key ? { ...batch, ...changes } : batch)));
  const move = (index: number, by: -1 | 1) =>
    setBatches((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  // An item set's lines go after the batch's rows (an empty starting row is dropped); the same item + size twice is
  // added up when saved
  const addItemSet = (batch: BatchDraft, setId: string) => {
    const set = itemSets.find((entry) => entry.id === setId);
    if (set) update(batch.key, { rows: [...batch.rows.filter((row) => row.itemId), ...toSetRows(set.lines)] });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result: BatchSetBatch[] = [];
    for (const [index, batch] of batches.entries()) {
      const name = batch.name.trim();
      if (!name) return setError(`Give batch ${index + 1} a name, e.g. Master Cabin.`);
      const lines = fromSetRows(batch.rows, itemById, ` in ${name}`);
      if (typeof lines === 'string') return setError(lines);
      result.push({ name, colour: batch.colour || null, lines });
    }
    setError(undefined);
    await onSubmit(result);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {batches.map((batch, index) => (
        <div key={batch.key} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <span className="w-8 shrink-0 font-bold text-accent-300">{`B${index + 1}`}</span>
            <Input
              className="min-w-0 flex-1"
              value={batch.name}
              onChange={(e) => update(batch.key, { name: e.target.value })}
              placeholder="Batch name, e.g. Master Cabin"
              aria-label={`Batch ${index + 1} name`}
            />
            <Select
              className="min-w-0 sm:!w-36"
              placeholder="No colour"
              options={BATCH_COLOUR_OPTIONS}
              value={batch.colour}
              onChange={(e) => update(batch.key, { colour: e.target.value as BatchColour | '' })}
              aria-label={`Batch ${index + 1} colour`}
            />
            {index > 0 && <IconButton icon={ArrowUp} label={`Move batch ${index + 1} up`} onClick={() => move(index, -1)} />}
            {index < batches.length - 1 && <IconButton icon={ArrowDown} label={`Move batch ${index + 1} down`} onClick={() => move(index, 1)} />}
            <IconButton icon={Trash2} label={`Remove batch ${index + 1}`} onClick={() => setBatches((current) => current.filter((entry) => entry.key !== batch.key))} />
          </div>
          <SetLineRows rows={batch.rows} onChange={(rows) => update(batch.key, { rows })} items={items} category={null} allCategories />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={Plus} onClick={() => update(batch.key, { rows: [...batch.rows, { ...EMPTY_SET_ROW }] })}>
              Add item
            </Button>
            {activeSets.length > 0 && (
              <Select
                className="min-w-0 sm:!w-60"
                placeholder="Add an item set…"
                options={activeSets.map((set) => ({ value: set.id, label: set.name }))}
                value=""
                onChange={(e) => addItemSet(batch, e.target.value)}
                aria-label={`Add an item set to batch ${index + 1}`}
              />
            )}
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        icon={Plus}
        onClick={() => {
          setBatches([...batches, emptyBatch(nextKey)]);
          setNextKey(nextKey + 1);
        }}
      >
        Add batch
      </Button>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
