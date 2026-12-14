import { useMemo } from 'react';
import { itemHooks } from '../../../hooks/catalogHooks';
import { itemLineLabel } from '../../../functions/batch_functions';
import type { BatchItemLine } from '../../../types/batch_interface';

// A batch's items, read only (James, 2026-12-08): on the Washing (Counted) and Drying (Washed) batch pages, so staff
// can see what's in it: each item and how many, no heading (the batch card above has the total). The same item in several groups is added up, but one with a description has its own row; the biggest counts first.
export function BatchItemList({ lines }: { lines: BatchItemLine[] }) {
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const rows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const line of lines) {
      if (line.quantity <= 0) continue;
      const name = itemLineLabel(line, itemById);
      totals.set(name, (totals.get(name) ?? 0) + line.quantity);
    }
    return [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [lines, itemById]);

  if (!rows.length) return null;
  return (
    <div className="rounded-2xl border border-accent-500 bg-brand-900/60 px-4 py-2">
      <ul>
        {rows.map(([name, quantity]) => (
          <li key={name} className="flex items-center justify-between gap-3 py-1">
            <span className="min-w-0 break-words text-accent-50">{name}</span>
            <span className="shrink-0 text-lg font-bold text-accent-100">{quantity}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
