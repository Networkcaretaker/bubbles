import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ShoppingCart, Warehouse } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Avatar, Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { stockOrderHooks, supplierPriceHooks, useStock } from '../../../hooks/stockHooks';
import { supplierHooks } from '../../../hooks/supplierHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { formatEuro } from '../../../functions/catalog_functions';
import { formatDay } from '../../../functions/shared_functions';
import { costPerUnit, currentPrices, formatStock, leftByBrand, localDate, packsFromSupplier, suggestedPacks, suppliersSelling } from '../../../functions/stock_functions';
import { formatAmount } from '../../../functions/washing_functions';
import { toast } from '../../../stores/toastStore';

type Step = 'view' | 'pack' | 'supplier' | 'packs';
const STEP_LABEL: Record<Step, string> = { view: '', supplier: 'Step 1 of 3 · Supplier', pack: 'Step 2 of 3 · Pack', packs: 'Step 3 of 3 · How many' };

// Laundry app → Inventory → a product (James, 2026-12-13): what's on the shelf, and Add to shopping list: 1. the
// supplier (only those selling it, cheapest first; whoever shops may only go to one shop); 2. the pack that supplier
// sells, with its price (skipped when there's only one); 3. how many packs (suggested to get back over the reorder
// level). It goes on that supplier's list; the admin app orders it.
export default function InventoryProduct() {
  const { staffId, productId } = useParams<{ staffId: string; productId: string }>();
  const navigate = useNavigate();
  const list = `/laundry-app/${staffId}/inventory`;
  const stock = useStock();
  const { data: allPrices = [] } = supplierPriceHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const { data: orders = [] } = stockOrderHooks.useList();
  const { data: member } = staffHooks.useOneNamed(staffId);
  const add = stockOrderHooks.useAddToList();

  const [step, setStep] = useState<Step>('view');
  const [brandId, setBrandId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [packs, setPacks] = useState(1);

  const product = stock.products.find((entry) => entry.id === productId);
  const mine = product ? stock.byProduct.get(product.id) : undefined;
  const packsOf = stock.brands.filter((brand) => brand.productId === productId && brand.status !== 'inactive').sort((a, b) => a.brand.localeCompare(b.brand) || a.pack.localeCompare(b.pack));
  const prices = currentPrices(allPrices.filter((price) => price.productId === productId));
  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Supplier';
  const brand = packsOf.find((entry) => entry.id === brandId);

  const page = (children: ReactNode, back: string | (() => void), buttons?: ReactNode) => (
    <AppPage
      title={product?.name ?? 'Inventory'}
      icon={Warehouse}
      subtitle={step !== 'view' ? <p className="truncate text-xs font-medium text-accent-300">Add to shopping list · {STEP_LABEL[step]}</p> : undefined}
      back={back}
      buttons={buttons}
    >
      {children}
    </AppPage>
  );

  if (stock.isLoading) return page(<LoadingState />, list);
  if (stock.error || !product) return page(<ErrorState message={stock.error?.message ?? 'Product not found.'} onRetry={stock.refetch} />, list);

  const onLists = orders.filter((order) => order.status !== 'received').flatMap((order) => order.lines.filter((line) => line.productId === product.id).map((line) => ({ order, line })));
  // Supplier first (James, 2026-12-13): only the suppliers selling one of its packs (any supplier when none has a
  // price yet), then the packs that supplier sells
  const selling = suppliersSelling(packsOf, prices);
  const theirPacks = supplierId ? packsFromSupplier(packsOf, prices, supplierId) : [];
  const choosePack = (id: string) => {
    setBrandId(id);
    const pack = packsOf.find((entry) => entry.id === id);
    setPacks(pack ? suggestedPacks(mine, product.reorderLevel, pack.packSize) : 1);
    setStep('packs');
  };
  const chooseSupplier = (id: string) => {
    setSupplierId(id);
    const offered = packsFromSupplier(packsOf, prices, id);
    if (offered.length === 1) choosePack(offered[0].pack.id);
    else setStep('pack');
  };

  if (step === 'supplier') {
    const cards = selling.length
      ? selling.map((entry) => ({
          id: entry.supplierId,
          subtitle: `from ${costPerUnit(entry.perUnit * 1000, 1000, mine?.unit ?? product.unit ?? 'ml')}`,
          // The cheapest, ties too; not marked when they all cost the same
          cheapest: entry.perUnit === selling[0].perUnit && selling.some((other) => other.perUnit !== selling[0].perUnit),
        }))
      : suppliers.filter((supplier) => supplier.status !== 'inactive').map((supplier) => ({ id: supplier.id, subtitle: 'No price yet', cheapest: false }));
    return page(
      <>
        <p className="text-lg font-medium text-white">Which shop or supplier?</p>
        <TouchGrid>
          {cards.map((card) => (
            <TouchCard
              key={card.id}
              title={supplierName(card.id)}
              subtitle={card.subtitle}
              avatar={<Avatar name={supplierName(card.id)} />}
              badge={card.cheapest ? <Badge tone="success">Cheapest</Badge> : undefined}
              onClick={() => chooseSupplier(card.id)}
            />
          ))}
        </TouchGrid>
      </>,
      () => setStep('view'),
    );
  }

  if (step === 'pack') {
    const lowest = Math.min(...theirPacks.map((entry) => (entry.price !== null && entry.pack.packSize > 0 ? entry.price / entry.pack.packSize : Infinity)));
    return page(
      <>
        <p className="text-lg font-medium text-white">Which pack from {supplierName(supplierId)}?</p>
        <TouchGrid>
          {theirPacks.map(({ pack, price }) => (
            <TouchCard
              key={pack.id}
              title={`${pack.pack || 'Pack'} (${formatAmount(pack.packSize, pack.unit)})`}
              subtitle={[pack.brand, price !== null && `${formatEuro(price)} · ${costPerUnit(price, pack.packSize, pack.unit)}`].filter(Boolean).join(' · ')}
              badge={theirPacks.length > 1 && price !== null && pack.packSize > 0 && price / pack.packSize === lowest ? <Badge tone="success">Cheapest</Badge> : undefined}
              onClick={() => choosePack(pack.id)}
            />
          ))}
        </TouchGrid>
      </>,
      () => setStep('supplier'),
    );
  }

  if (step === 'packs' && brand) {
    const supplier = suppliers.find((entry) => entry.id === supplierId);
    const price = prices.find((entry) => entry.brandId === brand.id && entry.supplierId === supplierId)?.price ?? null;
    const save = async () => {
      try {
        await add.mutateAsync({
          supplierId,
          line: { brandId: brand.id, productId: product.id, packs, pricePerPack: price, addedBy: member ? { staffId: member.id, name: member.name } : null },
          method: supplier?.buying === 'shop' ? 'collect' : 'delivered',
        });
      } catch {
        return; // The error message is shown automatically; stay here
      }
      toast.success(`${product.name} × ${packs} added to ${supplier?.name ?? 'the'} shopping list`);
      setStep('view');
    };
    const back = theirPacks.length === 1 ? () => setStep('supplier') : () => setStep('pack');
    return page(
      <>
        <TouchCounter
          label={`${brand.pack || 'Pack'} (${brand.brand}) from ${supplier?.name ?? ''}`}
          hint={[price !== null && `${formatEuro(price)} a pack`, product.reorderLevel != null && `Suggested ${suggestedPacks(mine, product.reorderLevel, brand.packSize)}, to get back over the reorder level`].filter(Boolean).join(' · ')}
          value={packs}
          onChange={setPacks}
          max={999}
        />
        {price !== null && packs > 0 && <p className="text-lg text-accent-100">About {formatEuro(price * packs)} without IVA</p>}
        <TouchButton wide icon={Check} onClick={save} disabled={packs < 1 || add.isPending}>
          Add to shopping list
        </TouchButton>
      </>,
      back,
    );
  }

  // The product: what's on the shelf, and what's on the shopping list
  return page(
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {mine?.tracked ? (
          <>
            <p className="flex flex-wrap items-center gap-3">
              <span className="text-3xl font-bold text-white">{formatStock(mine.total, mine.unit)}</span>
              {mine.low && <Badge tone="warning">Low</Badge>}
              {mine.daysLeft !== null && <span className="text-lg text-accent-200">about {mine.daysLeft} days left</span>}
            </p>
            {leftByBrand(mine, stock.brands).map((entry) => (
              <p key={entry.brandId} className="flex justify-between gap-3 text-lg">
                <span className="min-w-0 truncate text-accent-100">{entry.name}</span>
                <span className="shrink-0 font-bold text-white">{formatStock(entry.left, mine.unit)}</span>
              </p>
            ))}
            {mine.lastCount && <p className="text-sm text-muted-300">Last counted {formatDay(localDate(mine.lastCount.countedAt))}</p>}
          </>
        ) : (
          <p className="text-lg text-accent-100">Not counted yet.</p>
        )}
      </div>
      {onLists.length > 0 && (
        <div className="space-y-1 rounded-2xl border border-accent-500/50 bg-brand-900/40 p-4">
          <p className="text-sm font-medium uppercase tracking-wider text-accent-300/80">On the shopping list</p>
          {onLists.map(({ order, line }, index) => (
            <p key={`${order.id}-${index}`} className="text-lg text-white">
              {supplierName(order.supplierId)} · {packsOf.find((entry) => entry.id === line.brandId)?.pack ?? 'Pack'} × {line.packs}
            </p>
          ))}
        </div>
      )}
      {packsOf.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="No brands yet" message="Brands are added on the product’s page in the admin app." />
      ) : (
        <TouchButton
          wide
          icon={ShoppingCart}
          onClick={() => setStep('supplier')}
        >
          Add to shopping list
        </TouchButton>
      )}
      <TouchButton wide variant="secondary" onClick={() => navigate(`${list}/shopping-list`)}>
        Open the shopping list
      </TouchButton>
    </>,
    list,
  );
}
