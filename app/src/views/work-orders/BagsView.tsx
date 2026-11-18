import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Batch } from '../../types/batch_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { Button } from '../../components/ui/Button';
import { plural } from '../../functions/shared_functions';
import { bagContents, batchLabel, batchesWithoutBags, countedItems, itemLineName } from '../../functions/batch_functions';
import { itemHooks } from '../../hooks/catalogHooks';

interface BagsViewProps {
  order: WorkOrder;
  batches: Batch[];
  labels: string[]; // "Villa Sol 1/3", 2/3…
  onSetItems: (count: number) => Promise<void>;
  saving: boolean;
}

// The bag labels (tap one to see what was in it), the total counted across the batches, and a button to copy that
// total into the work order's items count once counting is done.
export function BagsView({ order, batches, labels, onSetItems, saving }: BagsViewProps) {
  const { data: items = [] } = itemHooks.useList();
  const [open, setOpen] = useState<number | null>(null);
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const counted = countedItems(batches);
  const contents = open ? bagContents(open, batches) : undefined;
  const unassigned = batchesWithoutBags(batches);
  const differs = counted > 0 && order.itemsCount !== counted;

  return (
    <div className="space-y-2">
      {/* Counted so far, and copying it to the work order */}
      <p className="text-accent-100">
        <span className="font-bold text-white">{plural(counted, 'item')}</span> counted in the batches
        {order.itemsCount != null && differs && <span className="text-warning-300"> (the work order says {order.itemsCount})</span>}
      </p>
      {differs && (
        <Button variant="secondary" onClick={() => onSetItems(counted)} loading={saving}>
          Set the work order's items to {counted}
        </Button>
      )}

      {/* Bag labels: tap one to see its items */}
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {labels.map((label, index) => {
            const bag = index + 1;
            const selected = open === bag;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setOpen(selected ? null : bag)}
                aria-expanded={selected}
                className={`rounded border border-dashed px-2 py-1 font-bold transition-colors ${
                  selected ? 'border-accent-200 bg-accent-700 text-white' : 'border-accent-400 bg-brand-950/60 text-white hover:border-accent-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {open && contents && (
        <div className="space-y-1 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <p className="font-bold text-white">{labels[open - 1]}</p>
          {contents.items.length === 0 && contents.listedElsewhere.length === 0 ? (
            <p className="text-muted-300">No counted items from this bag yet. Batches say which bags they came from (on the batch's Details).</p>
          ) : (
            <>
              {contents.items.map((entry) => (
                <div key={`${entry.itemId}|${entry.size ?? ''}`} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">{itemLineName(entry, itemById)}</span>
                  <span className="font-bold">{entry.quantity}</span>
                </div>
              ))}
              {contents.items.length > 0 && (
                <div className="flex justify-between gap-2 border-t border-brand-800 pt-1">
                  <span className="font-bold">{contents.merged.length ? 'Total' : 'Total in this bag'}</span>
                  <span className="font-bold text-white">{contents.total}</span>
                </div>
              )}
              {/* Batches merged from several bags: all their items are listed here, with the first bag */}
              {contents.merged.map(({ batch, otherBags }) => (
                <p key={batch.id} className="text-xs text-muted-300">
                  Includes bag {otherBags.map((other) => `${other}/${order.bagsCount}`).join(', ')}:{' '}
                  <Link to={`/batches/${batch.id}`} className="text-accent-300 hover:text-white">
                    {batchLabel(batch)}
                  </Link>{' '}
                  was made from bags {batch.bagNumbers.join(', ')}
                </p>
              ))}
              {contents.listedElsewhere.map(({ batch, firstBag }) => (
                <p key={batch.id} className="text-xs text-muted-300">
                  Items from this bag in{' '}
                  <Link to={`/batches/${batch.id}`} className="text-accent-300 hover:text-white">
                    {batchLabel(batch)}
                  </Link>{' '}
                  are listed with{' '}
                  <button type="button" className="text-accent-300 underline hover:text-white" onClick={() => setOpen(firstBag)}>
                    {labels[firstBag - 1] ?? `bag ${firstBag}`}
                  </button>{' '}
                  (merged from bags {batch.bagNumbers.join(', ')})
                </p>
              ))}
            </>
          )}
        </div>
      )}

      {unassigned.length > 0 && (
        <p className="text-xs text-muted-300">
          Not linked to a bag: {unassigned.map((batch) => `${batchLabel(batch)} (${plural(countedItems([batch]), 'item')})`).join(', ')}
        </p>
      )}
    </div>
  );
}
