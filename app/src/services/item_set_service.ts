import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import type { ItemSet, ItemSetLine } from '../types/item_set_interface';
import { mergeSetLines } from '../functions/item_set_functions';

const base = createCrudService<ItemSet>('item-sets', { label: 'item set', sort: [orderBy('name')] });

// Each line needs an item and a whole number of 1 or more; repeated item + size lines are merged
function checkedLines(lines: ItemSetLine[]): ItemSetLine[] {
  for (const line of lines) {
    if (!line.itemId) throw new AppError('Choose an item on each line of the set.', 'invalid');
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new AppError('Each item in a set needs an amount of 1 or more.', 'invalid');
  }
  return mergeSetLines(lines.map((line) => ({ itemId: line.itemId, size: line.size ?? null, quantity: line.quantity })));
}

function checked<T extends Partial<ItemSet>>(data: T): T {
  const result: T = { ...data };
  if ('name' in data) {
    const name = (data.name ?? '').trim();
    if (!name) throw new AppError('An item set needs a name.', 'invalid');
    result.name = name;
  }
  if (data.lines) {
    result.lines = checkedLines(data.lines);
    result.itemIds = [...new Set(result.lines.map((line) => line.itemId))];
  }
  return result;
}

// Nothing points at a set yet, so it can always be deleted
export const itemSetService = {
  ...base,
  create: (data: NewRecord<ItemSet>) => base.create(checked({ ...data, lines: data.lines ?? [], notes: data.notes ?? [] })),
  update: (id: string, changes: RecordChanges<ItemSet>) => base.update(id, checked(changes)),
};
