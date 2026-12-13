import { useParams } from 'react-router-dom';
import { FlaskConical, PackagePlus, ShoppingCart, Warehouse } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { stockOrderHooks, useStock } from '../../../hooks/stockHooks';
import { formatStock } from '../../../functions/stock_functions';

// Laundry app → Inventory (James, 2026-12-13): every product's stock, Low first. Tap one to see it and add it to the
// shopping list. The shopping list and Delivery in are at the top.
export default function Inventory() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const stock = useStock();
  const { data: orders = [] } = stockOrderHooks.useList();
  const onList = orders.filter((order) => order.status !== 'received').reduce((sum, order) => sum + order.lines.length, 0);

  const rows = stock.products
    .filter((product) => product.status !== 'inactive' && (stock.brands.some((brand) => brand.productId === product.id) || stock.byProduct.get(product.id)?.tracked))
    .map((product) => ({ product, stock: stock.byProduct.get(product.id) }))
    .sort((a, b) => Number(Boolean(b.stock?.low)) - Number(Boolean(a.stock?.low)) || a.product.name.localeCompare(b.product.name));

  return (
    <AppPage
      title="Inventory"
      icon={Warehouse}
      back={base}
      buttons={
        <>
          <TouchButton variant="secondary" icon={ShoppingCart} to={`${base}/inventory/shopping-list`}>
            Shopping list{onList ? ` (${onList})` : ''}
          </TouchButton>
          <TouchButton variant="secondary" icon={PackagePlus} to={`${base}/stock-delivery`}>
            Delivery in
          </TouchButton>
        </>
      }
    >
      {stock.isLoading && <LoadingState />}
      {stock.error && <ErrorState message={stock.error.message} onRetry={stock.refetch} />}
      {!stock.isLoading && !stock.error && rows.length === 0 && (
        <EmptyState icon={Warehouse} title="No stock yet" message="Products and their brands are set up in the admin app, under Setup → Products." />
      )}
      <TouchGrid>
        {rows.map(({ product, stock: productStock }) => (
          <TouchCard
            key={product.id}
            to={`${base}/inventory/${product.id}`}
            icon={FlaskConical}
            title={product.name}
            subtitle={
              productStock?.tracked
                ? [formatStock(productStock.total, productStock.unit), productStock.daysLeft !== null && `about ${productStock.daysLeft} days left`].filter(Boolean).join(' · ')
                : 'Not counted yet'
            }
            badge={productStock?.low ? <Badge tone="warning">Low</Badge> : undefined}
          />
        ))}
      </TouchGrid>
    </AppPage>
  );
}
