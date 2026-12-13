import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { stockCountHooks, useStock } from '../../hooks/stockHooks';
import { formatStock, leftByBrand } from '../../functions/stock_functions';
import { toast } from '../../stores/toastStore';
import type { CountLine } from '../../types/stock_interface';

// "2026-12-13T09:30" for a datetime-local field, in local time
const localNow = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

// A stock take (James, 2026-12-13): how many packs of each brand are on the shelf, part packs allowed (2.5). Fill in
// the products counted; a product with any brand filled in is counted (its empty brands as 0), the others are left
// as they are. Next to each brand is what the app expects, so differences stand out.
export function StockTakeForm({ productId: onlyProduct, onDone }: { productId?: string; onDone: () => void }) {
  const stock = useStock();
  const create = stockCountHooks.useCreate();
  const [productFilter, setProductFilter] = useState(onlyProduct ?? '');
  const [countedAt, setCountedAt] = useState(localNow());
  const [note, setNote] = useState('');
  const [packs, setPacks] = useState<Record<string, string>>({}); // brandId → packs typed
  const [error, setError] = useState<string | null>(null);

  const withBrands = stock.products
    .filter((product) => product.status !== 'inactive' && stock.brands.some((brand) => brand.productId === product.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = productFilter ? withBrands.filter((product) => product.id === productFilter) : withBrands;
  const brandsOf = (productId: string) => stock.brands.filter((brand) => brand.productId === productId).sort((a, b) => Number(a.status === 'inactive') - Number(b.status === 'inactive') || a.brand.localeCompare(b.brand));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const lines: CountLine[] = [];
    const productIds: string[] = [];
    for (const product of shown) {
      const brands = brandsOf(product.id);
      if (!brands.some((brand) => (packs[brand.id] ?? '').trim() !== '')) continue;
      for (const brand of brands) {
        const typed = (packs[brand.id] ?? '').trim();
        const value = typed === '' ? 0 : Number(typed.replace(',', '.'));
        if (!(Number.isFinite(value) && value >= 0)) return setError(`Enter the packs of ${product.name} — ${brand.brand} as a number, e.g. 2 or 2.5.`);
        lines.push({ brandId: brand.id, productId: product.id, packs: value });
      }
      productIds.push(product.id);
    }
    if (!productIds.length) return setError('Fill in the packs of at least one product.');
    setError(null);
    try {
      await create.mutateAsync({ countedAt: new Date(countedAt).toISOString(), lines, productIds, brandIds: [...new Set(lines.map((line) => line.brandId))], note: note.trim() });
    } catch {
      return;
    }
    toast.success(`Stock take saved for ${productIds.length === 1 ? '1 product' : `${productIds.length} products`}`);
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        {!onlyProduct && (
          <Field label="Products">
            <Select placeholder="All products" options={withBrands.map((product) => ({ value: product.id, label: product.name }))} value={productFilter} onChange={(e) => setProductFilter(e.target.value)} />
          </Field>
        )}
        <Field label="Counted at" required>
          <Input type="datetime-local" value={countedAt} onChange={(e) => setCountedAt(e.target.value)} />
        </Field>
      </FieldRow>
      <p className="text-xs text-muted-300">Packs on the shelf, part packs too (e.g. 2.5). Leave a product empty to skip it; in a product you count, an empty brand counts as 0.</p>
      {stock.isLoading && <p className="text-muted-300">Loading…</p>}
      {!stock.isLoading && shown.length === 0 && <p className="text-muted-300">No products with brands yet. Add brands on each product’s page first.</p>}
      {shown.map((product) => {
        const productStock = stock.byProduct.get(product.id);
        const left = productStock ? leftByBrand(productStock, stock.brands) : [];
        return (
          <div key={product.id} className="space-y-2 border-l-2 border-accent-400 pl-3">
            <p className="font-bold text-white">
              {product.name}
              {productStock?.tracked && <span className="font-normal text-muted-300"> · expected {formatStock(productStock.total, productStock.unit)}</span>}
            </p>
            {brandsOf(product.id).map((brand) => {
              const expected = (left.find((entry) => entry.brandId === brand.id)?.left ?? 0) / (brand.packSize || 1);
              return (
                <div key={brand.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {brand.brand} <span className="text-xs text-accent-200">{brand.pack}</span>
                    {productStock?.tracked && <span className="text-xs text-muted-300"> · expected {Math.round(expected * 10) / 10}</span>}
                  </span>
                  <div className="w-24 shrink-0">
                    <Input compact inputMode="decimal" aria-label={`Packs of ${product.name} — ${brand.brand}`} value={packs[brand.id] ?? ''} onChange={(e) => setPacks({ ...packs, [brand.id]: e.target.value })} />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      <Field label="Note">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-danger-300">{error}</p>}
      <FormActions onCancel={onDone} submitting={create.isPending} submitLabel="Save stock take" />
    </form>
  );
}
