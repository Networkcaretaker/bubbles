import { useState } from 'react';
import type { FormEvent } from 'react';
import { ListChecks, Plus, Trash2 } from 'lucide-react';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { deliveryHooks, productBrandHooks, stockOrderHooks, supplierPriceHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { todayString } from '../../functions/quote_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { brandLabel, currentPrices, lineIds, stockOrderStatusLabel } from '../../functions/stock_functions';
import { toast } from '../../stores/toastStore';
import type { DeliveryLine, StockOrder } from '../../types/stock_interface';

interface Row {
  brandId: string;
  packs: string;
  price: string;
  savePrice: boolean; // Save as the supplier's new price when it differs from their current one
}

const emptyRow = (): Row => ({ brandId: '', packs: '1', price: '', savePrice: true });

// Record a delivery (James, 2026-12-13): the supplier, the day, their invoice, and a line per brand with the packs and
// the price per pack (filled in from the supplier's current price). A price that differs can be saved as their new
// price, which adds to the price history.
// The brands are the ones the chosen supplier sells (all of them when it has no prices yet; James 2026-12-13).
// From a shopping list: opened from it (order), or with Fill in from the shopping list once the supplier is chosen;
// its lines are filled in, and saving deletes the list (the delivery is the record).
export function DeliveryForm({ supplierId: givenSupplier, order, onDone }: { supplierId?: string; order?: StockOrder; onDone: () => void }) {
  const fixedSupplier = order?.supplierId ?? givenSupplier;
  const { data: suppliers = [] } = supplierHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: allPrices = [] } = supplierPriceHooks.useList();
  const createDelivery = deliveryHooks.useCreate();
  const createPrice = supplierPriceHooks.useCreate();
  const removeOrder = stockOrderHooks.useRemove();
  const { data: orders = [] } = stockOrderHooks.useList();

  const [supplierId, setSupplierId] = useState(fixedSupplier ?? '');
  const [date, setDate] = useState(todayString());
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const rowsFrom = (list: StockOrder): Row[] =>
    list.lines.map((line) => ({ brandId: line.brandId, packs: String(line.packs), price: line.pricePerPack !== null ? String(line.pricePerPack) : '', savePrice: true }));
  const [rows, setRows] = useState<Row[]>(order?.lines.length ? rowsFrom(order) : [emptyRow()]);
  const [linkedId, setLinkedId] = useState<string | null>(order?.id ?? null); // The shopping list this delivery fills
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const current = currentPrices(allPrices.filter((price) => price.supplierId === supplierId));
  const currentPrice = (brandId: string) => current.find((price) => price.brandId === brandId)?.price;
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  // The brands this supplier sells; all of them when it has no prices yet. A brand already on a row stays offered.
  const active = brands.filter((brand) => brand.status !== 'inactive');
  const sold = active.filter((brand) => currentPrice(brand.id) !== undefined);
  const offered = sold.length ? sold : active;
  const label = (brand: (typeof brands)[number]) => `${productName(brand.productId)} — ${brandLabel(brand)}${currentPrice(brand.id) === undefined ? ' (no price)' : ''}`;
  const brandOptionsFor = (brandId: string) =>
    (offered.some((brand) => brand.id === brandId) ? offered : [...offered, ...brands.filter((brand) => brand.id === brandId)])
      .map((brand) => ({ value: brand.id, label: label(brand) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  // The supplier's open shopping list (ordered first), and the one this delivery fills, if any
  const linked = orders.find((entry) => entry.id === linkedId);
  const openList = orders
    .filter((entry) => entry.supplierId === supplierId && entry.status !== 'received' && entry.lines.length > 0)
    .sort((a, b) => Number(b.status === 'ordered') - Number(a.status === 'ordered'))[0];

  const setRow = (index: number, changes: Partial<Row>) => setRows((all) => all.map((row, i) => (i === index ? { ...row, ...changes } : row)));
  const chooseBrand = (index: number, brandId: string) => {
    const price = currentPrice(brandId);
    setRow(index, { brandId, price: price !== undefined ? String(price) : '' });
  };
  const chooseSupplier = (id: string) => {
    if (id !== supplierId) setLinkedId(null);
    setSupplierId(id);
    // Refill the prices from the new supplier
    const prices = currentPrices(allPrices.filter((price) => price.supplierId === id));
    setRows((all) => all.map((row) => ({ ...row, price: (() => { const found = prices.find((price) => price.brandId === row.brandId); return found ? String(found.price) : ''; })() })));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supplierId) return setError('Choose the supplier.');
    const used = rows.filter((row) => row.brandId);
    if (!used.length) return setError('Add at least one brand.');
    const lines: DeliveryLine[] = [];
    for (const row of used) {
      const brand = brands.find((entry) => entry.id === row.brandId);
      const packs = Number(row.packs.replace(',', '.'));
      const price = row.price.trim() === '' ? null : Number(row.price.replace(',', '.'));
      if (!brand) return setError('A brand on the list no longer exists. Remove that row.');
      if (!(Number.isFinite(packs) && packs > 0)) return setError(`Enter how many packs of ${brand.brand} came in.`);
      if (price !== null && !(Number.isFinite(price) && price >= 0)) return setError(`Enter the price of one pack of ${brand.brand}, e.g. 12.50, or leave it empty.`);
      lines.push({ brandId: brand.id, productId: brand.productId, packs, pricePerPack: price === null ? null : Math.round(price * 100) / 100 });
    }
    setError(null);
    setSaving(true);
    try {
      await createDelivery.mutateAsync({ date, supplierId, reference: reference.trim(), note: note.trim(), lines, ...lineIds(lines), receivedBy: null });
      if (linkedId) await removeOrder.mutateAsync(linkedId); // The list is done: the delivery is the record (James, 2026-12-13)
      // New prices: lines whose price differs from the supplier's current one, when ticked
      const newPrices = lines.filter((line, index) => line.pricePerPack !== null && line.pricePerPack !== currentPrice(line.brandId) && used[index].savePrice);
      for (const line of newPrices) {
        await createPrice.mutateAsync({ supplierId, brandId: line.brandId, productId: line.productId, price: line.pricePerPack as number, date, note: reference.trim() ? `From delivery ${reference.trim()}` : 'From a delivery' });
      }
      const supplierName = suppliers.find((supplier) => supplier.id === supplierId)?.name ?? 'the supplier';
      toast.success(`Delivery from ${supplierName} recorded${newPrices.length ? `, with ${newPrices.length === 1 ? 'a new price' : `${newPrices.length} new prices`}` : ''}`);
      onDone();
    } catch {
      // The error message is shown automatically; keep the form open
    } finally {
      setSaving(false);
    }
  };

  const total = rows.reduce((sum, row) => {
    const packs = Number(row.packs.replace(',', '.'));
    const price = Number(row.price.replace(',', '.'));
    return row.brandId && row.price.trim() && Number.isFinite(packs) && Number.isFinite(price) ? sum + packs * price : sum;
  }, 0);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        {!fixedSupplier && (
          <Field label="Supplier" required>
            <Select
              placeholder="Choose…"
              options={suppliers.filter((supplier) => supplier.status !== 'inactive').map((supplier) => ({ value: supplier.id, label: supplier.name }))}
              value={supplierId}
              onChange={(e) => chooseSupplier(e.target.value)}
            />
          </Field>
        )}
        <Field label="Date" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </FieldRow>
      {linked ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-success-400/60 bg-success-500/10 p-3">
          <ListChecks className="h-4 w-4 shrink-0 text-success-300" />
          <p className="min-w-0 flex-1 text-sm text-white">Filled in from the shopping list ({stockOrderStatusLabel(linked).toLowerCase()}). Change anything that’s different; saving takes the list away.</p>
          {!order && (
            <Button variant="secondary" onClick={() => setLinkedId(null)}>
              Don’t use the list
            </Button>
          )}
        </div>
      ) : (
        openList && (
          <Button
            icon={ListChecks}
            onClick={() => {
              setRows(rowsFrom(openList));
              setLinkedId(openList.id);
            }}
          >
            Fill in from the shopping list ({openList.lines.length === 1 ? '1 item' : `${openList.lines.length} items`}, {stockOrderStatusLabel(openList).toLowerCase()})
          </Button>
        )
      )}
      <Field label="Invoice or delivery note">
        <Input value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>

      <div className="space-y-2">
        {rows.map((row, index) => {
          const price = row.price.trim() === '' ? null : Number(row.price.replace(',', '.'));
          const was = row.brandId ? currentPrice(row.brandId) : undefined;
          const differs = row.brandId && price !== null && Number.isFinite(price) && price !== was;
          return (
            <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Field label={`Brand ${index + 1}`}>
                    <Select placeholder={supplierId ? 'Choose…' : 'Choose the supplier first'} disabled={!supplierId} options={brandOptionsFor(row.brandId)} value={row.brandId} onChange={(e) => chooseBrand(index, e.target.value)} />
                  </Field>
                </div>
                {rows.length > 1 && <IconButton icon={Trash2} label="Remove this brand" onClick={() => setRows((all) => all.filter((_, i) => i !== index))} />}
              </div>
              <FieldRow>
                <Field label="Packs">
                  <Input inputMode="decimal" value={row.packs} onChange={(e) => setRow(index, { packs: e.target.value })} />
                </Field>
                <Field label="Price per pack (without IVA)" hint={was !== undefined ? `Their current price: ${formatEuro(was)}` : 'No price from them yet'}>
                  <Input inputMode="decimal" placeholder="€" value={row.price} onChange={(e) => setRow(index, { price: e.target.value })} />
                </Field>
              </FieldRow>
              {differs && (
                <label className="flex items-center gap-2 text-xs text-accent-100">
                  <input type="checkbox" checked={row.savePrice} onChange={(e) => setRow(index, { savePrice: e.target.checked })} />
                  Save {formatEuro(price as number)} as their new price from this day
                </label>
              )}
            </div>
          );
        })}
        <Button variant="secondary" icon={Plus} onClick={() => setRows((all) => [...all, emptyRow()])}>
          Add another brand
        </Button>
      </div>

      {total > 0 && <p className="text-accent-100">Total {formatEuro(total)} without IVA</p>}
      <Field label="Note">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-danger-300">{error}</p>}
      <FormActions onCancel={onDone} submitting={saving} submitLabel="Record delivery" />
    </form>
  );
}
