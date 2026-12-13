import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Euro, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { IconButton } from '../../components/ui/IconButton';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, Spinner } from '../../components/ui/States';
import { productBrandHooks, supplierPriceHooks } from '../../hooks/stockHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { DEFAULT_PRODUCT_UNIT, PRODUCT_UNIT_OPTIONS, formatAmount, productUnitLabel } from '../../functions/washing_functions';
import { costPerUnit, currentPrices } from '../../functions/stock_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { Product, ProductStatus, ProductUnit } from '../../types/product_interface';
import type { ProductBrand } from '../../types/stock_interface';
import { PriceForm } from '../stock/PriceForm';
import type { PriceValues } from '../stock/PriceForm';

type BrandValues = Pick<ProductBrand, 'brand' | 'pack' | 'packSize' | 'unit' | 'barcode' | 'status'>;
type Editing = { kind: 'new' } | { kind: 'brand'; id: string } | { kind: 'price'; brandId: string } | null;

// The brands and packs of a product we buy (James, 2026-12-13), each with every supplier's current price and what that
// comes to per litre, kilo or capsule. The cheapest are marked. Any brand counts towards the product's stock.
export function BrandsSection({ product }: { product: Product }) {
  const brandsQuery = productBrandHooks.useList();
  const { data: allPrices = [] } = supplierPriceHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const createBrand = productBrandHooks.useCreate();
  const updateBrand = productBrandHooks.useUpdate();
  const removeBrand = productBrandHooks.useRemove();
  const createPrice = supplierPriceHooks.useCreate();
  const [editing, setEditing] = useState<Editing>(null);

  const brands = (brandsQuery.data ?? []).filter((brand) => brand.productId === product.id).sort((a, b) => Number(a.status === 'inactive') - Number(b.status === 'inactive') || a.brand.localeCompare(b.brand));
  const prices = currentPrices(allPrices.filter((price) => price.productId === product.id));
  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Deleted supplier';
  const perUnit = (price: number, brand: ProductBrand) => (brand.packSize > 0 ? price / brand.packSize : Infinity);
  // The cheapest current prices per ml, g or capsule, over the active brands: all of them when they tie as shown
  // (e.g. two packs both €0.19 per capsule, James 2026-12-13). Not marked when every price is the cheapest.
  const activeBrandIds = new Set(brands.filter((brand) => brand.status !== 'inactive').map((brand) => brand.id));
  const compared = prices
    .filter((price) => activeBrandIds.has(price.brandId))
    .map((price) => {
      const brand = brands.find((entry) => entry.id === price.brandId);
      return { id: price.id, cost: brand ? perUnit(price.price, brand) : Infinity, shown: brand ? costPerUnit(price.price, brand.packSize, brand.unit) : '' };
    });
  const lowest = compared.reduce<(typeof compared)[number] | null>((best, entry) => (!best || entry.cost < best.cost ? entry : best), null);
  const cheapestIds = new Set(lowest && lowest.cost < Infinity ? compared.filter((entry) => entry.cost === lowest.cost || entry.shown === lowest.shown).map((entry) => entry.id) : []);
  const showCheapest = cheapestIds.size > 0 && cheapestIds.size < compared.length;

  const saveBrand = async (values: BrandValues) => {
    try {
      if (editing?.kind === 'brand') await updateBrand.mutateAsync({ id: editing.id, changes: values });
      else await createBrand.mutateAsync({ ...values, productId: product.id });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(editing?.kind === 'brand' ? 'Brand saved' : `${values.brand} added`);
    setEditing(null);
  };

  const deleteBrand = async (brand: ProductBrand) => {
    const confirmed = await confirmDialog({ title: `Delete ${brand.brand} (${brand.pack || 'pack'})?`, message: 'Only while it has no prices. To keep its history, set it to Inactive instead.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeBrand.mutateAsync(brand.id);
    } catch {
      return;
    }
    toast.success(`${brand.brand} deleted`);
  };

  const savePrice = async (values: PriceValues) => {
    try {
      await createPrice.mutateAsync({ ...values, productId: product.id });
    } catch {
      return;
    }
    toast.success(`Price added for ${supplierName(values.supplierId)}`);
    setEditing(null);
  };

  const supplierOptions = suppliers.filter((supplier) => supplier.status !== 'inactive').map((supplier) => ({ value: supplier.id, label: supplier.name }));

  return (
    <Section
      title={`Brands${brands.length ? ` (${brands.length})` : ''}`}
      actions={<IconButton icon={editing?.kind === 'new' ? X : Plus} label={editing?.kind === 'new' ? 'Cancel' : 'Add a brand'} active={editing?.kind === 'new'} onClick={() => setEditing(editing?.kind === 'new' ? null : { kind: 'new' })} />}
    >
      {editing?.kind === 'new' && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <BrandForm unit={product.unit ?? DEFAULT_PRODUCT_UNIT} onSubmit={saveBrand} onCancel={() => setEditing(null)} submitting={createBrand.isPending} submitLabel="Add brand" />
        </div>
      )}
      {brandsQuery.isLoading && <Spinner className="h-5 w-5" />}
      {brandsQuery.error && <ErrorState message={brandsQuery.error.message} onRetry={() => brandsQuery.refetch()} />}
      {!brandsQuery.isLoading && !brandsQuery.error && brands.length === 0 && editing?.kind !== 'new' && (
        <p className="text-muted-300">No brands yet. Use + to add the brands and packs we buy, e.g. Bosque Verde 5 L bottle. Any brand counts towards this product’s stock.</p>
      )}
      {brands.map((brand) =>
        editing?.kind === 'brand' && editing.id === brand.id ? (
          <div key={brand.id} className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <BrandForm initial={brand} unit={brand.unit} onSubmit={saveBrand} onCancel={() => setEditing(null)} submitting={updateBrand.isPending} />
          </div>
        ) : (
          <div key={brand.id} className="space-y-1 border-l-2 border-accent-400 pl-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {/* The pack first, in white, with how much is in it (James, 2026-12-13); the brand under it */}
                <p className="font-bold text-white">
                  {brand.pack || 'Pack'} <span className="font-normal text-accent-200">({formatAmount(brand.packSize, brand.unit)})</span>{' '}
                  {brand.status === 'inactive' && <Badge tone="muted">Inactive</Badge>}
                </p>
                <p className="text-xs text-accent-200">{[brand.brand, brand.barcode && `Barcode ${brand.barcode}`].filter(Boolean).join(' · ')}</p>
              </div>
              <IconButton icon={Euro} label={`Add a price for ${brand.brand}`} active={editing?.kind === 'price' && editing.brandId === brand.id} onClick={() => setEditing(editing?.kind === 'price' && editing.brandId === brand.id ? null : { kind: 'price', brandId: brand.id })} />
              <IconButton icon={Pencil} label="Change" onClick={() => setEditing({ kind: 'brand', id: brand.id })} />
              <IconButton icon={Trash2} label="Delete" onClick={() => deleteBrand(brand)} disabled={removeBrand.isPending} />
            </div>
            {editing?.kind === 'price' && editing.brandId === brand.id && (
              <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
                <PriceForm initial={{ brandId: brand.id }} suppliers={supplierOptions} onSubmit={savePrice} onCancel={() => setEditing(null)} submitting={createPrice.isPending} submitLabel="Add price" />
              </div>
            )}
            {prices
              .filter((price) => price.brandId === brand.id)
              .map((price) => (
                <p key={price.id} className="flex flex-wrap items-center gap-x-2 text-xs">
                  <Link to={`/suppliers/${price.supplierId}`} className="font-bold hover:text-accent-300">
                    {supplierName(price.supplierId)}
                  </Link>
                  <span className="text-white">{formatEuro(price.price)}</span>
                  <span className="text-accent-200">{costPerUnit(price.price, brand.packSize, brand.unit)}</span>
                  <span className="text-muted-300">from {formatDay(price.date)}</span>
                  {showCheapest && cheapestIds.has(price.id) && <Badge tone="success">Cheapest</Badge>}
                </p>
              ))}
          </div>
        ),
      )}
    </Section>
  );
}

function BrandForm({ initial, unit: defaultUnit, onSubmit, onCancel, submitting, submitLabel = 'Save' }: {
  initial?: ProductBrand;
  unit: ProductUnit;
  onSubmit: (values: BrandValues) => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel?: string;
}) {
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [pack, setPack] = useState(initial?.pack ?? '');
  const [packSize, setPackSize] = useState(initial ? String(initial.packSize) : '');
  const [unit, setUnit] = useState<ProductUnit>(initial?.unit ?? defaultUnit);
  const [barcode, setBarcode] = useState(initial?.barcode ?? '');
  const [status, setStatus] = useState<ProductStatus>(initial?.status ?? 'active');
  const [errors, setErrors] = useState<{ brand?: string; packSize?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const size = Number(packSize.replace(',', '.'));
    const found = {
      brand: brand.trim() ? undefined : 'Enter the brand, e.g. Bosque Verde',
      packSize: Number.isFinite(size) && size > 0 ? undefined : `Enter how much is in one pack, in ${productUnitLabel(unit)}`,
    };
    setErrors(found);
    if (found.brand || found.packSize) return;
    onSubmit({ brand: brand.trim(), pack: pack.trim(), packSize: size, unit, barcode: barcode.trim(), status });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Brand" required error={errors.brand}>
          <Input placeholder="e.g. Bosque Verde" value={brand} onChange={(e) => setBrand(e.target.value)} aria-invalid={Boolean(errors.brand)} />
        </Field>
        <Field label="Pack">
          <Input placeholder="e.g. 5 L bottle" value={pack} onChange={(e) => setPack(e.target.value)} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Amount in one pack" required error={errors.packSize} hint={unit === 'ml' ? 'In ml: 5000 for a 5 L bottle' : unit === 'g' ? 'In g: 2000 for a 2 kg box' : 'Capsules in the box'}>
          <Input inputMode="decimal" value={packSize} onChange={(e) => setPackSize(e.target.value)} aria-invalid={Boolean(errors.packSize)} />
        </Field>
        <Field label="Unit" hint="The product’s unit">
          <Select options={PRODUCT_UNIT_OPTIONS} value={unit} onChange={(e) => setUnit(e.target.value as ProductUnit)} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Barcode" hint="Optional">
          <Input inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
        </Field>
        <Field label="Status" hint="Inactive: no longer bought">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
