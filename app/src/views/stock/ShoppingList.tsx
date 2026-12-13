import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, PackageCheck, Trash2, Undo2, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { Input, Select } from '../../components/ui/Form';
import { productBrandHooks, stockOrderHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { localDate, orderTotal, STOCK_ORDER_METHOD_OPTIONS, stockOrderStatusLabel } from '../../functions/stock_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { OrderLine, StockOrder, StockOrderMethod } from '../../types/stock_interface';
import { DeliveryForm } from './DeliveryForm';

// The shopping lists (James, 2026-12-13): one per supplier, added to from here or the laundry app. The admin app
// orders: On the list → Ordered (or To collect), then Received (or Bought) records the delivery from it, and the
// list goes (James, 2026-12-13): the delivery is the record.
export function ShoppingList() {
  const { data: orders = [] } = stockOrderHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const update = stockOrderHooks.useUpdate();
  const remove = stockOrderHooks.useRemove();
  const [receiving, setReceiving] = useState<string | null>(null);

  const open = orders.filter((order) => order.status !== 'received').sort((a, b) => Number(b.status === 'ordered') - Number(a.status === 'ordered'));
  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Deleted supplier';
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const packName = (id: string) => {
    const brand = brands.find((entry) => entry.id === id);
    return brand ? `${brand.pack || 'Pack'} (${brand.brand})` : 'Deleted brand';
  };

  const change = async (order: StockOrder, changes: Partial<StockOrder>, message: string) => {
    try {
      await update.mutateAsync({ id: order.id, changes });
    } catch {
      return;
    }
    toast.success(message);
  };

  const setLines = (order: StockOrder, lines: OrderLine[]) =>
    lines.length ? change(order, { lines }, 'List saved') : removeOrder(order);

  const removeOrder = async (order: StockOrder) => {
    const confirmed = await confirmDialog({ title: `Delete ${supplierName(order.supplierId)}’s list?`, message: order.status === 'ordered' ? 'It has been ordered: only delete it if the order was cancelled.' : undefined, confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(order.id);
    } catch {
      return;
    }
    toast.success('List deleted');
  };

  return (
    <Section title={`Shopping list${open.length ? ` (${open.length})` : ''}`}>
      {open.length === 0 && <p className="text-muted-300">Nothing on the list. Add a product with the cart on its card on the Stock page, or from the laundry app’s Inventory.</p>}
      {open.map((order) => (
        <div key={order.id} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/suppliers/${order.supplierId}`} className="font-bold text-white hover:text-accent-300">
              {supplierName(order.supplierId)}
            </Link>
            <Badge tone={order.status === 'ordered' ? 'success' : 'brand'}>{stockOrderStatusLabel(order)}</Badge>
            {order.orderedAt && <span className="text-xs text-muted-300">since {formatDay(localDate(order.orderedAt))}</span>}
            <div className="ml-auto w-36">
              <Select compact options={STOCK_ORDER_METHOD_OPTIONS} value={order.method} onChange={(e) => change(order, { method: e.target.value as StockOrderMethod }, 'Saved')} aria-label="Collected or delivered" />
            </div>
          </div>
          {order.lines.map((line, index) => (
            <div key={`${line.brandId}-${index}`} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="text-white">{productName(line.productId)}</span> <span className="text-xs text-accent-200">{packName(line.brandId)}</span>
                {line.addedBy && <span className="text-xs text-muted-300"> · asked for by {line.addedBy.name}</span>}
              </span>
              <span className="shrink-0 text-xs text-accent-200">{line.pricePerPack !== null ? formatEuro(line.pricePerPack) : 'no price'}</span>
              {order.status === 'list' ? (
                <div className="w-16 shrink-0">
                  <Input
                    compact
                    inputMode="numeric"
                    aria-label={`Packs of ${productName(line.productId)}`}
                    defaultValue={String(line.packs)}
                    onBlur={(e) => {
                      const packs = Number(e.target.value);
                      if (Number.isInteger(packs) && packs > 0 && packs !== line.packs) setLines(order, order.lines.map((entry, i) => (i === index ? { ...entry, packs } : entry)));
                      else e.target.value = String(line.packs);
                    }}
                  />
                </div>
              ) : (
                <span className="w-16 shrink-0 text-right font-bold text-white">× {line.packs}</span>
              )}
              {order.status === 'list' && <IconButton icon={X} label="Take off the list" onClick={() => setLines(order, order.lines.filter((_, i) => i !== index))} />}
            </div>
          ))}
          {orderTotal(order) > 0 && <p className="text-xs text-accent-100">About {formatEuro(orderTotal(order))} without IVA</p>}
          {receiving === order.id ? (
            <div className="rounded-lg border border-accent-500/30 bg-brand-950/40 p-3">
              <DeliveryForm order={order} onDone={() => setReceiving(null)} />
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {order.status === 'list' && (
                <Button icon={Check} onClick={() => change(order, { status: 'ordered', orderedAt: new Date().toISOString() }, order.method === 'collect' ? 'Ready to collect' : 'Marked as ordered')}>
                  {order.method === 'collect' ? 'Ready to collect' : 'Mark as ordered'}
                </Button>
              )}
              {order.status === 'ordered' && (
                <>
                  <Button icon={PackageCheck} onClick={() => setReceiving(order.id)}>
                    {order.method === 'collect' ? 'Bought' : 'Received'}
                  </Button>
                  <Button variant="secondary" icon={Undo2} onClick={() => change(order, { status: 'list', orderedAt: null }, 'Back on the list')}>
                    Back to the list
                  </Button>
                </>
              )}
              <Button variant="secondary" icon={Trash2} onClick={() => removeOrder(order)}>
                Delete
              </Button>
            </div>
          )}
        </div>
      ))}
    </Section>
  );
}
