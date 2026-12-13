import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Pencil, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { Field, FormActions, Input } from '../../components/ui/Form';
import { Spinner } from '../../components/ui/States';
import { useStock } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { formatStock, localDate } from '../../functions/stock_functions';
import { productUnitLabel } from '../../functions/washing_functions';
import { toast } from '../../stores/toastStore';
import type { Product } from '../../types/product_interface';
import { StockTakeForm } from '../stock/StockTakeForm';

// A product's stock (James, 2026-12-13): how much is left and of which deliveries (oldest is used first), what was
// used since the last stock take, its reorder level, and a stock take for just this product.
export function StockSection({ product }: { product: Product }) {
  const stock = useStock();
  const { data: suppliers = [] } = supplierHooks.useList();
  const update = productHooks.useUpdate();
  const [mode, setMode] = useState<'reorder' | 'count' | null>(null);

  const mine = stock.byProduct.get(product.id);
  const brandOf = (id: string) => stock.brands.find((brand) => brand.id === id);
  const supplierName = (id?: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? '';
  const hasBrands = stock.brands.some((brand) => brand.productId === product.id);

  return (
    <Section
      title="Stock"
      actions={
        <>
          <IconButton icon={mode === 'reorder' ? X : Pencil} label={mode === 'reorder' ? 'Cancel' : 'Set the reorder level'} active={mode === 'reorder'} onClick={() => setMode(mode === 'reorder' ? null : 'reorder')} />
          {hasBrands && <IconButton icon={mode === 'count' ? X : ClipboardCheck} label={mode === 'count' ? 'Cancel' : 'Stock take'} active={mode === 'count'} onClick={() => setMode(mode === 'count' ? null : 'count')} />}
        </>
      }
    >
      {mode === 'reorder' && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <ReorderForm
            product={product}
            onSubmit={async (reorderLevel) => {
              try {
                await update.mutateAsync({ id: product.id, changes: { reorderLevel } });
              } catch {
                return;
              }
              toast.success('Reorder level saved');
              setMode(null);
            }}
            onCancel={() => setMode(null)}
            submitting={update.isPending}
          />
        </div>
      )}
      {mode === 'count' && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <StockTakeForm productId={product.id} onDone={() => setMode(null)} />
        </div>
      )}

      {!product.unit && <p className="text-xs text-warning-300">No usual unit yet: stock is counted in ml until one is set under Details.</p>}
      {stock.isLoading ? (
        <Spinner className="h-5 w-5" />
      ) : !mine?.tracked ? (
        <p className="text-muted-300">
          {hasBrands ? 'Not counted yet. A stock take (the clipboard) or a delivery starts its stock.' : 'Add the brands we buy below, then a stock take or a delivery starts its stock.'}
        </p>
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-2">
            <span className={`text-lg font-bold ${mine.total < 0 ? 'text-danger-300' : 'text-white'}`}>{formatStock(mine.total, mine.unit)}</span>
            {mine.low && <Badge tone="warning">Low</Badge>}
            {mine.daysLeft !== null && <span className="text-accent-200">about {mine.daysLeft} days left</span>}
            {mine.value !== null && mine.value > 0 && <span className="text-muted-300">worth {formatEuro(mine.value)}</span>}
          </p>
          {mine.total < 0 && <p className="text-xs text-danger-300">More was used than recorded: a delivery may be missing. A stock take sets it right.</p>}
          <p className="text-xs text-muted-300">
            {mine.lastCount ? `Counted ${formatDay(localDate(mine.lastCount.countedAt))}` : `From the first delivery, ${formatDay(localDate(mine.startedAt as string))}`}
            {` · used since: ${formatStock(mine.used, mine.unit)} in ${mine.washes === 1 ? '1 wash' : `${mine.washes} washes`}`}
            {mine.perDay > 0 && ` · about ${formatStock(mine.perDay, mine.unit)} a day`}
          </p>
          {mine.skipped.length > 0 && (
            <p className="text-xs text-warning-300">
              {mine.skipped.length === 1 ? '1 wash' : `${mine.skipped.length} washes`} since then {mine.skipped.length === 1 ? 'has' : 'have'} no amount of it, or one in another unit, so {mine.skipped.length === 1 ? 'it isn’t' : 'they aren’t'} counted:{' '}
              {mine.skipped.slice(0, 5).map((step) => formatDay(localDate(step.startedAt))).join(', ')}
              {mine.skipped.length > 5 && '…'}
            </p>
          )}
          <p className="pt-1 text-xs font-medium uppercase tracking-wider text-accent-300/80">On the shelf, used oldest first</p>
          {mine.lots.filter((lot) => lot.left > 0).length === 0 && <p className="text-muted-300">Nothing left.</p>}
          {mine.lots
            .filter((lot) => lot.left > 0)
            .map((lot, index) => (
              <p key={`${lot.recordId}-${lot.brandId}-${index}`} className="flex flex-wrap gap-x-2 text-xs">
                {/* The pack, then its brand (James, 2026-12-13): a product can have several packs of one brand */}
                <span className="font-bold text-white">
                  {brandOf(lot.brandId) ? `${brandOf(lot.brandId)?.pack || 'Pack'} (${brandOf(lot.brandId)?.brand})` : 'Deleted brand'}
                </span>
                <span className="text-accent-100">
                  {formatStock(lot.left, mine.unit)} of {formatStock(lot.amount, mine.unit)}
                </span>
                <span className="text-muted-300">
                  {lot.source === 'count' ? `counted ${formatDay(lot.date)}` : `delivered ${formatDay(lot.date)}`}
                  {lot.supplierId && (
                    <>
                      {' by '}
                      <Link to={`/suppliers/${lot.supplierId}`} className="hover:text-accent-300">
                        {supplierName(lot.supplierId)}
                      </Link>
                    </>
                  )}
                </span>
              </p>
            ))}
        </>
      )}
      <p className="pt-1 text-xs text-muted-300">
        Reorder level: {product.reorderLevel != null ? formatStock(product.reorderLevel, product.unit ?? 'ml') : 'not set'}
      </p>
    </Section>
  );
}

function ReorderForm({ product, onSubmit, onCancel, submitting }: { product: Product; onSubmit: (level: number | null) => void; onCancel: () => void; submitting: boolean }) {
  const unit = product.unit ?? 'ml';
  const [value, setValue] = useState(product.reorderLevel != null ? String(product.reorderLevel) : '');
  const [error, setError] = useState<string>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim() === '') return onSubmit(null);
    const level = Number(value.replace(',', '.'));
    if (!(Number.isFinite(level) && level >= 0)) return setError(`Enter an amount in ${productUnitLabel(unit)}, or leave it empty`);
    onSubmit(level);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field
        label={`Reorder level (${productUnitLabel(unit)})`}
        error={error}
        hint={unit === 'ml' ? 'Shows as Low at or under this, e.g. 5000 for 5 L. Empty: never Low' : unit === 'g' ? 'e.g. 2000 for 2 kg. Empty: never Low' : 'Empty: never Low'}
      >
        <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={Boolean(error)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
