import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import type { BatchSet, BatchSetBatch } from '../types/batch_set_interface';
import { mergeSetLines } from '../functions/item_set_functions';

const base = createCrudService<BatchSet>('batch-sets', { label: 'batch set', sort: [orderBy('name')] });

// Each batch needs a name; each line an item and a whole number of 1 or more. Repeated item + size lines in a batch
// are merged.
function checkedBatches(batches: BatchSetBatch[]): BatchSetBatch[] {
  return batches.map((batch) => {
    const name = (batch.name ?? '').trim();
    if (!name) throw new AppError('Give each batch in the set a name, e.g. Master Cabin.', 'invalid');
    for (const line of batch.lines) {
      if (!line.itemId) throw new AppError(`Choose an item on each line of ${name}.`, 'invalid');
      if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new AppError(`Each item in ${name} needs an amount of 1 or more.`, 'invalid');
    }
    return {
      name,
      colour: batch.colour ?? null,
      lines: mergeSetLines(batch.lines.map((line) => ({ itemId: line.itemId, size: line.size ?? null, quantity: line.quantity }))),
    };
  });
}

function checked<T extends Partial<BatchSet>>(data: T): T {
  const result: T = { ...data };
  if ('name' in data) {
    const name = (data.name ?? '').trim();
    if (!name) throw new AppError('A batch set needs a name.', 'invalid');
    result.name = name;
  }
  if (data.batches) {
    result.batches = checkedBatches(data.batches);
    result.itemIds = [...new Set(result.batches.flatMap((batch) => batch.lines.map((line) => line.itemId)))];
  }
  return result;
}

// Nothing points at a set (the batches made from it are copies), so it can always be deleted
export const batchSetService = {
  ...base,
  create: (data: NewRecord<BatchSet>) => base.create(checked({ ...data, batches: data.batches ?? [], notes: data.notes ?? [] })),
  update: (id: string, changes: RecordChanges<BatchSet>) => base.update(id, checked(changes)),
};
