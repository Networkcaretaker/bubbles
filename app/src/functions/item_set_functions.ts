import type { CatalogItem, ItemSize } from '../types/item_interface';
import { toPositiveWholeNumber } from './shared_functions';
import type { ItemSet, ItemSetLine } from '../types/item_set_interface';
import { itemLineName, splitDefaultServices } from './batch_functions';
import type { BatchItemLine } from '../types/batch_interface';

// What the New item set form starts with
export const NEW_ITEM_SET: Pick<ItemSet, 'name' | 'category' | 'status'> = { name: '', category: 'bed-linen', status: 'active' };

// How many pieces the set holds, e.g. 7 for 1 duvet + 1 fitted + 1 flat + 4 pillow covers
export const setPieceCount = (set: Pick<ItemSet, 'lines'>) => set.lines.reduce((total, line) => total + line.quantity, 0);

// "Super King Duvet × 1"
export const formatSetLine = (line: ItemSetLine, items: Map<string, Pick<CatalogItem, 'name'>>) => `${itemLineName(line, items)} × ${line.quantity}`;

// "Super King Duvet × 1, Large Pillow Cover × 4", or '' when empty
export const formatSetLines = (set: Pick<ItemSet, 'lines'>, items: Map<string, Pick<CatalogItem, 'name'>>) =>
  set.lines.map((line) => formatSetLine(line, items)).join(', ');

// The same item and size twice become one line with both amounts, in the order they first appear
export function mergeSetLines(lines: ItemSetLine[]): ItemSetLine[] {
  const merged: ItemSetLine[] = [];
  for (const line of lines) {
    const same = merged.find((entry) => entry.itemId === line.itemId && entry.size === line.size);
    if (same) same.quantity += line.quantity;
    else merged.push({ ...line });
  }
  return merged;
}

// A set's lines as new batch item lines (James, 2026-12-05): each with the set's size and amount (× how many sets),
// the item's usual services, and the group (e.g. the set's name). Lines whose item was deleted are left out.
export function setToBatchLines(
  set: Pick<ItemSet, 'lines'>,
  items: Map<string, CatalogItem>,
  group: string,
  sets = 1,
): { lines: Omit<BatchItemLine, 'id'>[]; missing: number } {
  const lines: Omit<BatchItemLine, 'id'>[] = [];
  let missing = 0;
  for (const line of set.lines) {
    const item = items.get(line.itemId);
    if (!item) {
      missing += 1;
      continue;
    }
    const usual = splitDefaultServices(item);
    lines.push({
      itemId: item.id,
      size: line.size ?? null,
      quantity: line.quantity * sets,
      group: group.trim(),
      serviceIds: usual.lineServiceIds,
      loadServiceIds: usual.loadServiceIds,
    });
  }
  return { lines, missing };
}

// ---------- The item rows of a set form (item sets, and each batch of a batch set) ----------

// One row as typed: item, size ('' = none chosen) and how many (text until saved)
export interface SetLineRow {
  itemId: string;
  size: ItemSize | '';
  quantity: string;
}

export const EMPTY_SET_ROW: SetLineRow = { itemId: '', size: '', quantity: '1' };

export const toSetRows = (lines: ItemSetLine[]): SetLineRow[] =>
  lines.length ? lines.map((line) => ({ itemId: line.itemId, size: line.size ?? '', quantity: String(line.quantity) })) : [{ ...EMPTY_SET_ROW }];

// The size to fill in when an item is chosen: its first size (sizes are kept in the standard order), or none
export const firstSize = (item: Pick<CatalogItem, 'sizes'> | undefined): ItemSize | '' => item?.sizes[0] ?? '';

// The rows as set lines, or what's wrong with them. Empty rows are left out. `where` names the batch, e.g. " in Master Cabin".
export function fromSetRows(rows: SetLineRow[], itemById: Map<string, CatalogItem>, where = ''): ItemSetLine[] | string {
  const lines: ItemSetLine[] = [];
  for (const row of rows) {
    if (!row.itemId && !row.size && (row.quantity === '' || row.quantity === '1')) continue;
    const item = itemById.get(row.itemId);
    if (!item) return `Choose an item on each line${where}, or remove the line.`;
    if (item.sizes.length > 0 && !row.size) return `Choose a size for ${item.name}${where}.`;
    const quantity = toPositiveWholeNumber(row.quantity);
    if (!quantity) return `Enter how many ${item.name}${where} (1 or more).`;
    lines.push({ itemId: item.id, size: row.size || null, quantity });
  }
  return lines;
}
