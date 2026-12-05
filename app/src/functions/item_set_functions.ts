import type { CatalogItem } from '../types/item_interface';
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
