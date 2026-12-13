import { useParams } from 'react-router-dom';
import { PackageCheck, ShoppingCart, Trash2 } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { IconButton } from '../../../components/ui/IconButton';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { productBrandHooks, stockOrderHooks } from '../../../hooks/stockHooks';
import { productHooks } from '../../../hooks/washingHooks';
import { supplierHooks } from '../../../hooks/supplierHooks';
import { formatEuro } from '../../../functions/catalog_functions';
import { orderTotal, stockOrderMethodLabel, stockOrderStatusLabel } from '../../../functions/stock_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { StockOrder } from '../../../types/stock_interface';

// Laundry app → Inventory → Shopping list (James, 2026-12-13): each supplier's list, with what's on it, the prices and
// whether we collect it or they deliver. The admin app orders; once ordered, Received (or Bought) records the
// delivery from the list. While it's still on the list, a line can be taken off.
export default function ShoppingList() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const orders = stockOrderHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const update = stockOrderHooks.useUpdate();
  const remove = stockOrderHooks.useRemove();

  const open = (orders.data ?? []).filter((order) => order.status !== 'received').sort((a, b) => Number(b.status === 'ordered') - Number(a.status === 'ordered'));
  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Supplier';
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Product';
  const packName = (id: string) => {
    const brand = brands.find((entry) => entry.id === id);
    return brand ? `${brand.pack || 'Pack'} (${brand.brand})` : '';
  };

  const takeOff = async (order: StockOrder, index: number) => {
    const line = order.lines[index];
    const confirmed = await confirmDialog({ title: `Take ${productName(line.productId)} off ${supplierName(order.supplierId)}’s list?`, confirmLabel: 'Take off' });
    if (!confirmed) return;
    try {
      const lines = order.lines.filter((_, i) => i !== index);
      if (lines.length) await update.mutateAsync({ id: order.id, changes: { lines } });
      else await remove.mutateAsync(order.id);
    } catch {
      return;
    }
    toast.success('Taken off the list');
  };

  return (
    <AppPage title="Shopping list" icon={ShoppingCart} back={`${base}/inventory`}>
      {orders.isLoading && <LoadingState />}
      {orders.error && <ErrorState message={orders.error.message} onRetry={() => orders.refetch()} />}
      {!orders.isLoading && !orders.error && open.length === 0 && (
        <EmptyState icon={ShoppingCart} title="Nothing on the list" message="Open a product in Inventory and tap Add to shopping list." />
      )}
      {open.map((order) => (
        <div key={order.id} className="space-y-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xl font-bold text-white">{supplierName(order.supplierId)}</p>
            <Badge tone={order.status === 'ordered' ? 'success' : 'brand'}>{stockOrderStatusLabel(order)}</Badge>
            <span className="text-sm text-accent-200">{stockOrderMethodLabel(order.method)}</span>
          </div>
          {order.lines.map((line, index) => (
            <div key={`${line.brandId}-${index}`} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg text-white">{productName(line.productId)}</p>
                <p className="truncate text-sm text-accent-200">
                  {[packName(line.brandId), line.pricePerPack !== null && `${formatEuro(line.pricePerPack)} a pack`, line.addedBy && `asked for by ${line.addedBy.name}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="shrink-0 text-2xl font-bold text-white">× {line.packs}</span>
              {order.status === 'list' && <IconButton icon={Trash2} label="Take off the list" onClick={() => takeOff(order, index)} />}
            </div>
          ))}
          {orderTotal(order) > 0 && <p className="text-accent-100">About {formatEuro(orderTotal(order))} without IVA</p>}
          {order.status === 'list' && <p className="text-sm text-muted-300">Ordered from the admin app.</p>}
          {order.status === 'ordered' && (
            <TouchButton wide icon={PackageCheck} to={`${base}/stock-delivery?order=${order.id}`}>
              {order.method === 'collect' ? 'Bought: put it in stock' : 'Received: put it in stock'}
            </TouchButton>
          )}
        </div>
      ))}
    </AppPage>
  );
}
