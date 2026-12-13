import { Trash2, X } from 'lucide-react';
import { Panel } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { stockCountHooks, useStock } from '../../hooks/stockHooks';
import { formatDay } from '../../functions/shared_functions';
import { localDate } from '../../functions/stock_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { StockCount } from '../../types/stock_interface';
import { StockTakeForm } from './StockTakeForm';

// Stock page → Stock takes (James, 2026-12-13): shown only when asked for. A new stock take, and the recent ones.
export function StockTakes({ onClose }: { onClose: () => void }) {
  const stock = useStock();
  const remove = stockCountHooks.useRemove();
  const productName = (id: string) => stock.products.find((product) => product.id === id)?.name ?? 'Deleted product';

  const deleteCount = async (count: StockCount) => {
    const confirmed = await confirmDialog({
      title: `Delete the stock take of ${formatDay(localDate(count.countedAt))}?`,
      message: 'The stock of the products it counted goes back to the stock take before it (or their first delivery).',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(count.id);
    } catch {
      return;
    }
    toast.success('Stock take deleted');
  };

  return (
    <Panel>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-lg font-bold text-white">Stock take</p>
          <IconButton icon={X} label="Close stock takes" onClick={onClose} />
        </div>
        <StockTakeForm onDone={onClose} />
        <p className="pt-2 text-xs font-medium uppercase tracking-wider text-accent-300/80">Recent stock takes</p>
        {stock.counts.length === 0 && <p className="text-muted-300">None yet. The first one is the opening stock.</p>}
        {stock.counts.slice(0, 10).map((count) => (
          <div key={count.id} className="flex items-start gap-2 border-l-2 border-accent-400 pl-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-white">
                {formatDay(localDate(count.countedAt))} {new Date(count.countedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                {count.createdBy && <span className="font-normal text-muted-300"> · {count.createdBy.name}</span>}
              </p>
              <p className="text-xs text-accent-200">{count.productIds.map(productName).join(' · ')}</p>
              {count.note && <p className="text-xs text-accent-100">{count.note}</p>}
            </div>
            <IconButton icon={Trash2} label="Delete this stock take" onClick={() => deleteCount(count)} disabled={remove.isPending} />
          </div>
        ))}
      </div>
    </Panel>
  );
}
