import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Euro, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { ErrorState, Spinner } from '../../components/ui/States';
import { productBrandHooks, supplierPriceHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { brandLabel, costPerUnit, currentPrices, priceChange, priceHistory } from '../../functions/stock_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { Supplier } from '../../types/supplier_interface';
import type { SupplierPrice } from '../../types/stock_interface';
import { PriceForm } from '../stock/PriceForm';
import type { PriceValues } from '../stock/PriceForm';

type Editing = { kind: 'new' } | { kind: 'again'; price: SupplierPrice } | { kind: 'fix'; price: SupplierPrice } | null;

// What a supplier charges (James, 2026-12-13): its current price for each brand and pack, with what that comes to per
// litre, kilo or capsule and the change from the price before. A new price keeps the old ones as the history.
export function PricesSection({ supplier }: { supplier: Supplier }) {
  const pricesQuery = supplierPriceHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const createPrice = supplierPriceHooks.useCreate();
  const updatePrice = supplierPriceHooks.useUpdate();
  const removePrice = supplierPriceHooks.useRemove();
  const [editing, setEditing] = useState<Editing>(null);
  const [historyOf, setHistoryOf] = useState<string | null>(null); // brandId

  const mine = (pricesQuery.data ?? []).filter((price) => price.supplierId === supplier.id);
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const brandOf = (id: string) => brands.find((brand) => brand.id === id);
  const current = currentPrices(mine).sort((a, b) => productName(a.productId).localeCompare(productName(b.productId)) || (brandOf(a.brandId)?.brand ?? '').localeCompare(brandOf(b.brandId)?.brand ?? ''));

  // Active brands, by product: "Oxi Blanco Gel — Bosque Verde · 5 L bottle"
  const brandOptions = brands
    .filter((brand) => brand.status !== 'inactive')
    .map((brand) => ({ value: brand.id, label: `${productName(brand.productId)} — ${brandLabel(brand)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const save = async (values: PriceValues) => {
    const brand = brandOf(values.brandId);
    if (!brand) return;
    try {
      if (editing?.kind === 'fix') await updatePrice.mutateAsync({ id: editing.price.id, changes: { ...values, productId: brand.productId } });
      else await createPrice.mutateAsync({ ...values, productId: brand.productId });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(editing?.kind === 'fix' ? 'Price saved' : `New price for ${brand.brand}`);
    setEditing(null);
  };

  const remove = async (price: SupplierPrice) => {
    const brand = brandOf(price.brandId);
    const confirmed = await confirmDialog({
      title: `Delete the price of ${formatDay(price.date)}?`,
      message: `${brand ? brandLabel(brand) : 'This brand'} at ${formatEuro(price.price)}. Only for a mistake: a new price keeps the old one as history.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removePrice.mutateAsync(price.id);
    } catch {
      return;
    }
    toast.success('Price deleted');
  };

  const form = (key: string, initial: Partial<PriceValues>, withBrands: boolean, label: string) => (
    <div key={key} className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
      <PriceForm
        initial={{ ...initial, supplierId: supplier.id }}
        brands={withBrands ? brandOptions : undefined}
        onSubmit={save}
        onCancel={() => setEditing(null)}
        submitting={createPrice.isPending || updatePrice.isPending}
        submitLabel={label}
      />
    </div>
  );

  return (
    <Section
      title={`Prices${current.length ? ` (${current.length})` : ''}`}
      actions={<IconButton icon={editing?.kind === 'new' ? X : Plus} label={editing?.kind === 'new' ? 'Cancel' : 'Add a price'} active={editing?.kind === 'new'} onClick={() => setEditing(editing?.kind === 'new' ? null : { kind: 'new' })} />}
    >
      {editing?.kind === 'new' && form('new', {}, true, 'Add price')}
      {pricesQuery.isLoading && <Spinner className="h-5 w-5" />}
      {pricesQuery.error && <ErrorState message={pricesQuery.error.message} onRetry={() => pricesQuery.refetch()} />}
      {!pricesQuery.isLoading && !pricesQuery.error && current.length === 0 && editing?.kind !== 'new' && (
        <p className="text-muted-300">No prices yet. Use + to add what they charge for a brand and pack. Brands are added on each product’s page.</p>
      )}
      {current.map((price) => {
        const brand = brandOf(price.brandId);
        const history = priceHistory(mine, supplier.id, price.brandId);
        const change = priceChange(price.price, history[1]?.price);
        const open = historyOf === price.brandId;
        return (
          <div key={price.id} className="space-y-1 border-l-2 border-accent-400 pl-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <Link to={`/products/${price.productId}`} className="font-bold text-white hover:text-accent-300">
                  {productName(price.productId)}
                </Link>
                <p className="text-xs text-accent-200">{brand ? brandLabel(brand) : 'Deleted brand'}</p>
                <p className="flex flex-wrap gap-x-2 text-xs">
                  <span className="font-bold text-white">{formatEuro(price.price)}</span>
                  {brand && <span className="text-accent-200">{costPerUnit(price.price, brand.packSize, brand.unit)}</span>}
                  <span className="text-muted-300">from {formatDay(price.date)}</span>
                  {change && <span className={price.price > (history[1]?.price ?? 0) ? 'text-warning-300' : 'text-success-300'}>{change}</span>}
                </p>
                {price.note && <p className="text-xs text-accent-100">{price.note}</p>}
              </div>
              <IconButton icon={Euro} label="New price" onClick={() => setEditing({ kind: 'again', price })} active={editing?.kind === 'again' && editing.price.id === price.id} />
              <IconButton icon={History} label={open ? 'Hide history' : `History (${history.length})`} active={open} onClick={() => setHistoryOf(open ? null : price.brandId)} />
            </div>
            {editing?.kind === 'again' && editing.price.id === price.id && form(`again-${price.id}`, { brandId: price.brandId, price: price.price }, false, 'Add new price')}
            {open &&
              history.map((entry) =>
                editing?.kind === 'fix' && editing.price.id === entry.id ? (
                  form(`fix-${entry.id}`, entry, false, 'Save')
                ) : (
                  <div key={entry.id} className="flex items-center gap-2 pl-2 text-xs">
                    <span className="w-24 shrink-0 text-muted-300">{formatDay(entry.date)}</span>
                    <span className="flex-1 text-white">
                      {formatEuro(entry.price)}
                      {entry.note && <span className="text-accent-100"> · {entry.note}</span>}
                    </span>
                    <IconButton icon={Pencil} label="Fix this price" onClick={() => setEditing({ kind: 'fix', price: entry })} />
                    <IconButton icon={Trash2} label="Delete this price" onClick={() => remove(entry)} disabled={removePrice.isPending} />
                  </div>
                ),
              )}
          </div>
        );
      })}
    </Section>
  );
}
