import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, PackagePlus, Trash2, Warehouse } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { deliveryHooks, stockCountHooks, useStock } from '../../hooks/stockHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { formatStock, leftByBrand, localDate } from '../../functions/stock_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { StockCount, StockDelivery } from '../../types/stock_interface';
import { DeliveryForm } from './DeliveryForm';
import { StockTakeForm } from './StockTakeForm';

// Stock (James, 2026-12-13): each product's stock, worked out from the last stock take, the deliveries since and what
// washing used since, oldest delivery first. Record a delivery or a stock take here; recent ones are listed below.
export default function Main() {
  const stock = useStock();
  const { data: suppliers = [] } = supplierHooks.useList();
  const removeDelivery = deliveryHooks.useRemove();
  const removeCount = stockCountHooks.useRemove();
  const [open, setOpen] = useState<'delivery' | 'count' | null>(null);

  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Deleted supplier';
  const productName = (id: string) => stock.products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const brandName = (id: string) => stock.brands.find((brand) => brand.id === id)?.brand ?? 'Deleted brand';

  // Products that have brands or stock, Low first
  const rows = stock.products
    .filter((product) => stock.brands.some((brand) => brand.productId === product.id) || stock.byProduct.get(product.id)?.tracked)
    .map((product) => ({ product, stock: stock.byProduct.get(product.id) }))
    .sort((a, b) => Number(Boolean(b.stock?.low)) - Number(Boolean(a.stock?.low)) || a.product.name.localeCompare(b.product.name));

  const deleteDelivery = async (delivery: StockDelivery) => {
    const confirmed = await confirmDialog({ title: `Delete the delivery from ${supplierName(delivery.supplierId)} of ${formatDay(delivery.date)}?`, message: 'Its stock comes off again. Prices saved from it are kept.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeDelivery.mutateAsync(delivery.id);
    } catch {
      return;
    }
    toast.success('Delivery deleted');
  };

  const deleteCount = async (count: StockCount) => {
    const confirmed = await confirmDialog({ title: `Delete the stock take of ${formatDay(localDate(count.countedAt))}?`, message: 'The stock of the products it counted goes back to the stock take before it (or their first delivery).', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeCount.mutateAsync(count.id);
    } catch {
      return;
    }
    toast.success('Stock take deleted');
  };

  const deliveryTotal = (delivery: StockDelivery) => delivery.lines.reduce((sum, line) => sum + (line.pricePerPack ?? 0) * line.packs, 0);

  return (
    <Page
      title="Stock"
      icon={Warehouse}
      actions={
        <>
          <IconButton icon={PackagePlus} label="Record a delivery" active={open === 'delivery'} onClick={() => setOpen(open === 'delivery' ? null : 'delivery')} />
          <IconButton icon={ClipboardCheck} label="Stock take" active={open === 'count'} onClick={() => setOpen(open === 'count' ? null : 'count')} />
        </>
      }
    >
      {open === 'delivery' && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">Record a delivery</p>
            <DeliveryForm onDone={() => setOpen(null)} />
          </div>
        </Panel>
      )}
      {open === 'count' && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">Stock take</p>
            <StockTakeForm onDone={() => setOpen(null)} />
          </div>
        </Panel>
      )}

      {stock.isLoading && <LoadingState />}
      {stock.error && <ErrorState message={stock.error.message} onRetry={stock.refetch} />}
      {!stock.isLoading && !stock.error && rows.length === 0 && (
        <EmptyState icon={Warehouse} title="No stock yet" message="Add brands on each product’s page, then record a stock take or a delivery." />
      )}

      {!stock.isLoading && !stock.error && rows.length > 0 && (
        <Section title="Products">
          {rows.map(({ product, stock: productStock }) => (
            <Link key={product.id} to={`/products/${product.id}`} className="block space-y-0.5 border-l-2 border-accent-400 pl-3 hover:text-accent-300">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-white">{product.name}</span>
                {productStock?.tracked ? (
                  <span className={productStock.total < 0 ? 'text-danger-300' : 'text-accent-100'}>{formatStock(productStock.total, productStock.unit)}</span>
                ) : (
                  <span className="text-muted-300">Not counted yet</span>
                )}
                {productStock?.low && <Badge tone="warning">Low</Badge>}
              </p>
              {productStock?.tracked && (
                <p className="text-xs text-accent-200">
                  {[
                    leftByBrand(productStock, stock.brands)
                      .map((entry) => `${entry.name} ${formatStock(entry.left, productStock.unit)}`)
                      .join(' · '),
                    productStock.daysLeft !== null && `about ${productStock.daysLeft} days left`,
                    productStock.value !== null && productStock.value > 0 && `worth ${formatEuro(productStock.value)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {productStock && productStock.total < 0 && <p className="text-xs text-danger-300">More used than recorded: time for a stock take.</p>}
              {productStock && productStock.skipped.length > 0 && (
                <p className="text-xs text-warning-300">
                  {productStock.skipped.length === 1 ? '1 wash' : `${productStock.skipped.length} washes`} with no amount or another unit: not counted
                </p>
              )}
            </Link>
          ))}
        </Section>
      )}

      <Section title="Deliveries">
        {stock.deliveries.length === 0 ? (
          <p className="text-muted-300">No deliveries yet. Record one with the box button at the top.</p>
        ) : (
          stock.deliveries.slice(0, 20).map((delivery) => (
            <div key={delivery.id} className="flex items-start gap-2 border-l-2 border-accent-400 pl-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white">
                  {formatDay(delivery.date)} ·{' '}
                  <Link to={`/suppliers/${delivery.supplierId}`} className="hover:text-accent-300">
                    {supplierName(delivery.supplierId)}
                  </Link>
                  {delivery.reference && <span className="font-normal text-muted-300"> · {delivery.reference}</span>}
                </p>
                <p className="text-xs text-accent-200">{delivery.lines.map((line) => `${productName(line.productId)} — ${brandName(line.brandId)} × ${line.packs}`).join(' · ')}</p>
                <p className="text-xs text-muted-300">
                  {[deliveryTotal(delivery) > 0 && `${formatEuro(deliveryTotal(delivery))} without IVA`, delivery.receivedBy && `Taken in by ${delivery.receivedBy.name}`, delivery.note].filter(Boolean).join(' · ')}
                </p>
              </div>
              <IconButton icon={Trash2} label="Delete this delivery" onClick={() => deleteDelivery(delivery)} disabled={removeDelivery.isPending} />
            </div>
          ))
        )}
      </Section>

      <Section title="Stock takes">
        {stock.counts.length === 0 ? (
          <p className="text-muted-300">No stock takes yet. The first one is the opening stock.</p>
        ) : (
          stock.counts.slice(0, 10).map((count) => (
            <div key={count.id} className="flex items-start gap-2 border-l-2 border-accent-400 pl-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white">
                  {formatDay(localDate(count.countedAt))} {new Date(count.countedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  {count.createdBy && <span className="font-normal text-muted-300"> · {count.createdBy.name}</span>}
                </p>
                <p className="text-xs text-accent-200">{count.productIds.map(productName).join(' · ')}</p>
                {count.note && <p className="text-xs text-accent-100">{count.note}</p>}
              </div>
              <IconButton icon={Trash2} label="Delete this stock take" onClick={() => deleteCount(count)} disabled={removeCount.isPending} />
            </div>
          ))
        )}
      </Section>
    </Page>
  );
}
