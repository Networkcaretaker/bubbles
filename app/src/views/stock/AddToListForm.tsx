import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { productBrandHooks, stockOrderHooks, supplierPriceHooks, useStock } from '../../hooks/stockHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { costPerUnit, packsFromSupplier, suggestedPacks, suppliersSelling } from '../../functions/stock_functions';
import { formatAmount } from '../../functions/washing_functions';
import { toast } from '../../stores/toastStore';
import type { Product } from '../../types/product_interface';

// Add a product to a supplier's shopping list (James, 2026-12-13). The supplier first (only those selling one of its
// packs, cheapest first; any supplier when none has a price yet), then the pack that supplier sells, then how many,
// suggested to get back over the reorder level.
export function AddToListForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: allPrices = [] } = supplierPriceHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const stock = useStock();
  const add = stockOrderHooks.useAddToList();

  const packs = brands.filter((brand) => brand.productId === product.id && brand.status !== 'inactive');
  const prices = allPrices.filter((price) => price.productId === product.id);
  const selling = suppliersSelling(packs, prices);
  const supplierChoices = selling.length
    ? selling.map((entry) => ({ value: entry.supplierId, label: suppliers.find((supplier) => supplier.id === entry.supplierId)?.name ?? 'Deleted supplier' }))
    : suppliers.filter((supplier) => supplier.status !== 'inactive').map((supplier) => ({ value: supplier.id, label: `${supplier.name} (no price)` }));

  const [supplierId, setSupplierId] = useState(supplierChoices.length === 1 ? supplierChoices[0].value : '');
  const theirPacks = supplierId ? packsFromSupplier(packs, prices, supplierId) : [];
  const [brandId, setBrandId] = useState('');
  const chosenBrand = brandId || (theirPacks.length === 1 ? theirPacks[0].pack.id : '');
  const chosen = theirPacks.find((entry) => entry.pack.id === chosenBrand);
  const [count, setCount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const suggested = chosen ? suggestedPacks(stock.byProduct.get(product.id), product.reorderLevel, chosen.pack.packSize) : 1;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const amount = count.trim() === '' ? suggested : Number(count);
    if (!supplierId) return setError('Choose the supplier.');
    if (!chosen) return setError('Choose the pack.');
    if (!(Number.isInteger(amount) && amount > 0)) return setError('Enter a whole number of packs, e.g. 2.');
    const supplier = suppliers.find((entry) => entry.id === supplierId);
    try {
      await add.mutateAsync({
        supplierId,
        line: { brandId: chosen.pack.id, productId: product.id, packs: amount, pricePerPack: chosen.price, addedBy: null },
        method: supplier?.buying === 'shop' ? 'collect' : 'delivered',
      });
    } catch {
      return;
    }
    toast.success(`${product.name} × ${amount} added to ${supplier?.name ?? 'the supplier'}’s list`);
    onDone();
  };

  if (!packs.length) return <p className="text-muted-300">Add the brands we buy on the product’s page first.</p>;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Supplier" required hint={selling.length ? undefined : 'No supplier has a price for it yet'}>
          <Select
            placeholder="Choose…"
            options={supplierChoices}
            value={supplierId}
            onChange={(e) => {
              setSupplierId(e.target.value);
              setBrandId('');
            }}
          />
        </Field>
        <Field label="Pack" required hint={chosen?.price != null ? costPerUnit(chosen.price, chosen.pack.packSize, chosen.pack.unit) : undefined}>
          <Select
            placeholder="Choose…"
            disabled={!supplierId}
            options={theirPacks.map(({ pack, price }) => ({
              value: pack.id,
              label: `${pack.pack || 'Pack'} (${pack.brand}, ${formatAmount(pack.packSize, pack.unit)})${price !== null ? ` · ${formatEuro(price)}` : ''}`,
            }))}
            value={chosenBrand}
            onChange={(e) => setBrandId(e.target.value)}
          />
        </Field>
      </FieldRow>
      <Field label="Packs" hint={chosen ? `Suggested: ${suggested}${product.reorderLevel != null ? ', to get back over the reorder level' : ''}` : undefined}>
        <Input inputMode="numeric" placeholder={String(suggested)} value={count} onChange={(e) => setCount(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-danger-300">{error}</p>}
      <FormActions onCancel={onDone} submitting={add.isPending} submitLabel="Add to list" />
    </form>
  );
}
