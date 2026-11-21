import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { WorkOrder } from '../../types/work_order_interface';
import { Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { compareExpected, itemLineName, totalsByItem } from '../../functions/batch_functions';
import { previousOrderLabel } from '../../functions/work_order_functions';
import { batchHooks } from '../../hooks/batchHooks';
import { itemHooks } from '../../hooks/catalogHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { quoteHooks } from '../../hooks/quoteHooks';
import { quoteNumber } from '../../functions/quote_functions';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// What we expected to receive (from a copy or a quote) against what the batches have counted, across all
// batches and sub-batches. Catches missing items and explains changes against a quote. Hidden when nothing is expected.
export default function ExpectedSection({ order }: { order: WorkOrder }) {
  const { data: batches = [] } = batchHooks.useForWorkOrder(order.id);
  const { data: items = [] } = itemHooks.useList();
  const { data: copiedFrom } = workOrderHooks.useOne(order.copiedFromId ?? undefined);
  const { data: quote } = quoteHooks.useOne(!order.copiedFromId ? (order.quoteId ?? undefined) : undefined);
  const updateOrder = workOrderHooks.useUpdate();

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const expectedItems = order.expectedItems;
  const expected = useMemo(() => expectedItems ?? [], [expectedItems]);
  const rows = useMemo(() => compareExpected(expected, totalsByItem(batches.flatMap((batch) => batch.itemLines ?? []))), [expected, batches]);

  if (expected.length === 0) return null;

  const totalExpected = rows.reduce((total, row) => total + row.expected, 0);
  const totalCounted = rows.reduce((total, row) => total + row.counted, 0);
  const differences = rows.filter((row) => row.difference !== 0).length;

  const clear = async () => {
    const confirmed = await confirmDialog({
      title: 'Clear the expected items?',
      message: 'The comparison disappears. The batches and their counts stay as they are.',
      confirmLabel: 'Clear',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await updateOrder.mutateAsync({ id: order.id, changes: { expectedItems: [] } });
    } catch {
      return;
    }
    toast.success('Expected items cleared');
  };

  return (
    <Section title="Expected vs counted" actions={<IconButton icon={X} label="Clear the expected items" onClick={clear} disabled={updateOrder.isPending} />}>
      {order.copiedFromId && (
        <p className="text-xs text-muted-300">
          Expected from{' '}
          {copiedFrom ? (
            <Link to={`/work-orders/${copiedFrom.id}`} className="text-accent-300 hover:text-white">
              {previousOrderLabel(copiedFrom)}
            </Link>
          ) : (
            'a previous order'
          )}
        </p>
      )}
      {!order.copiedFromId && order.quoteId && (
        <p className="text-xs text-muted-300">
          Expected from{' '}
          <Link to={`/quotes/${order.quoteId}`} className="text-accent-300 hover:text-white">
            {quote ? `${quoteNumber(quote)} · ${quote.name}` : 'the quote'}
          </Link>
        </p>
      )}

      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-1">
        <span className="text-xs text-muted-300">Item</span>
        <span className="text-right text-xs text-muted-300">Expected</span>
        <span className="text-right text-xs text-muted-300">Counted</span>
        <span className="text-xs text-muted-300" />
        {rows.map((row) => {
          const name = itemLineName(row, itemById);
          return (
            <div key={`${row.itemId}|${row.size ?? ''}`} className="contents">
              <span className="min-w-0 truncate">{name}</span>
              <span className="text-right">{row.expected || '—'}</span>
              <span className="text-right font-bold">{row.counted || '—'}</span>
              <span className="flex justify-end">
                {row.difference === 0 ? (
                  <span className="flex items-center gap-1 text-success-300">
                    <Check className="h-3 w-3" aria-hidden="true" /> OK
                  </span>
                ) : row.counted === 0 ? (
                  <span className="text-muted-300">not counted</span>
                ) : (
                  <span className="flex items-center gap-1 text-warning-300">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    {row.difference > 0 ? `+${row.difference}` : row.difference}
                  </span>
                )}
              </span>
            </div>
          );
        })}
        <span className="border-t border-brand-800 pt-1 font-bold">Total</span>
        <span className="border-t border-brand-800 pt-1 text-right font-bold">{totalExpected}</span>
        <span className="border-t border-brand-800 pt-1 text-right font-bold">{totalCounted}</span>
        <span className="border-t border-brand-800 pt-1 text-right text-xs text-muted-300">
          {differences ? `${differences} to check` : 'all match'}
        </span>
      </div>
    </Section>
  );
}
