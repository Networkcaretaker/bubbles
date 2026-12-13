import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, ListChecks, PackagePlus, Store } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Avatar } from '../../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../../components/ui/States';
import { Input } from '../../../components/ui/Form';
import { supplierHooks } from '../../../hooks/supplierHooks';
import { deliveryHooks, productBrandHooks, stockOrderHooks, supplierPriceHooks } from '../../../hooks/stockHooks';
import { productHooks } from '../../../hooks/washingHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { todayString } from '../../../functions/quote_functions';
import { currentPrices, lineIds, packLabel, stockOrderStatusLabel } from '../../../functions/stock_functions';
import { toast } from '../../../stores/toastStore';
import type { DeliveryLine, StockOrder } from '../../../types/stock_interface';

type Step = 'supplier' | 'brands' | 'check';
const STEP_LABEL: Record<Step, string> = { supplier: 'Step 1 of 3 · Supplier', brands: 'Step 2 of 3 · What came in', check: 'Step 3 of 3 · Check' };

// Laundry app → Delivery in (James, 2026-12-13): staff record products arriving. 1. the supplier; 2. how many packs of
// each pack that supplier sells (the ones they have prices for; James 2026-12-13: no Other brands; all packs when they
// have no prices yet, and any pack on their shopping list); 3. check, an optional
// delivery note number, and Save. The prices come from the supplier's current prices (staff don't see them); the
// admin app can change them. Saved with today's date and who took it in.
// From the shopping list (James 2026-12-13): opened from it (?order=…), or with Fill in from the shopping list once the
// supplier is chosen, when that supplier has an open list. The packs are filled in from the list (and can still be
// changed), at the list's prices, and saving deletes the list (James, 2026-12-13): the delivery is the record.
export default function StockDelivery() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const home = `/laundry-app/${staffId}`;
  const { data: suppliers, isLoading } = supplierHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: prices = [] } = supplierPriceHooks.useList();
  const { data: member } = staffHooks.useOneNamed(staffId);
  const create = deliveryHooks.useCreate();
  const [params] = useSearchParams();
  const { data: orders = [] } = stockOrderHooks.useList();
  const removeOrder = stockOrderHooks.useRemove();
  const urlOrder = orders.find((entry) => entry.id === params.get('order') && entry.status !== 'received');

  const [step, setStep] = useState<Step>('supplier');
  const [supplierId, setSupplierId] = useState('');
  const [packs, setPacks] = useState<Record<string, number>>({});
  const [reference, setReference] = useState('');
  const [fromOrder, setFromOrder] = useState<string | null>(null); // The shopping list this delivery fills
  const [urlApplied, setUrlApplied] = useState(false);

  const fillFrom = (list: StockOrder) => {
    setFromOrder(list.id);
    setSupplierId(list.supplierId);
    setPacks(Object.fromEntries(list.lines.map((line) => [line.brandId, line.packs])));
  };
  // Opened from the shopping list: fill it in once it has loaded
  if (urlOrder && !urlApplied) {
    setUrlApplied(true);
    fillFrom(urlOrder);
    setStep('brands');
  }
  const order = orders.find((entry) => entry.id === fromOrder && entry.status !== 'received');
  // The chosen supplier's open list, ordered first
  const openList = orders
    .filter((entry) => entry.supplierId === supplierId && entry.status !== 'received' && entry.lines.length > 0)
    .sort((a, b) => Number(b.status === 'ordered') - Number(a.status === 'ordered'))[0];
  const back = urlOrder ? `${home}/inventory/shopping-list` : home;

  const page = (children: ReactNode, back: string | (() => void), buttons?: ReactNode) => (
    <AppPage title="Delivery in" icon={PackagePlus} subtitle={<p className="truncate text-xs font-medium text-accent-300">{STEP_LABEL[step]}</p>} back={back} buttons={buttons}>
      {children}
    </AppPage>
  );

  const supplier = suppliers?.find((entry) => entry.id === supplierId);
  const current = currentPrices(prices.filter((price) => price.supplierId === supplierId));
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Product';
  const active = brands.filter((brand) => brand.status !== 'inactive').sort((a, b) => productName(a.productId).localeCompare(productName(b.productId)) || a.brand.localeCompare(b.brand));
  const theirs = active.filter((brand) => current.some((price) => price.brandId === brand.id));
  // What this supplier sells, plus anything already filled in (e.g. from their list); everything when they have no prices
  const shown = theirs.length ? active.filter((brand) => theirs.includes(brand) || (packs[brand.id] ?? 0) > 0) : active;
  const chosen = active.filter((brand) => (packs[brand.id] ?? 0) > 0);

  if (step === 'supplier') {
    const list = (suppliers ?? []).filter((entry) => entry.status !== 'inactive');
    return page(
      isLoading ? (
        <LoadingState />
      ) : list.length === 0 ? (
        <EmptyState icon={Store} title="No suppliers yet" message="Suppliers are added in the admin app, under Setup → Suppliers." />
      ) : (
        <>
          <p className="text-lg font-medium text-white">Who is the delivery from?</p>
          <TouchGrid>
            {list.map((entry) => (
              <TouchCard
                key={entry.id}
                title={entry.name}
                subtitle={entry.buying === 'shop' ? 'We buy at the shop' : entry.buying === 'delivered' ? 'They deliver' : undefined}
                avatar={<Avatar name={entry.name} />}
                onClick={() => {
                  if (entry.id !== supplierId) {
                    setPacks({});
                    setFromOrder(null);
                  }
                  setSupplierId(entry.id);
                  setStep('brands');
                }}
              />
            ))}
          </TouchGrid>
        </>
      ),
      back,
    );
  }

  const counter = (brandId: string) => {
    const brand = active.find((entry) => entry.id === brandId);
    if (!brand) return null;
    return (
      <TouchCounter
        key={brand.id}
        label={`${productName(brand.productId)} — ${brand.brand}`}
        hint={packLabel(brand)}
        value={packs[brand.id] ?? 0}
        onChange={(value) => setPacks({ ...packs, [brand.id]: value })}
      />
    );
  };

  if (step === 'brands') {
    return page(
      <>
        <p className="text-lg font-medium text-white">How many packs of each came in from {supplier?.name}?</p>
        {order ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-success-400/60 bg-success-500/10 p-4">
            <ListChecks className="h-6 w-6 shrink-0 text-success-300" />
            <p className="min-w-0 flex-1 text-lg text-white">
              Filled in from the shopping list ({stockOrderStatusLabel(order).toLowerCase()}). Change anything that’s different; saving takes the list away.
            </p>
            {!urlOrder && (
              <TouchButton variant="secondary" onClick={() => setFromOrder(null)}>
                Don’t use the list
              </TouchButton>
            )}
          </div>
        ) : (
          openList && (
            <TouchButton wide icon={ListChecks} onClick={() => fillFrom(openList)}>
              Fill in from the shopping list ({openList.lines.length === 1 ? '1 item' : `${openList.lines.length} items`}, {stockOrderStatusLabel(openList).toLowerCase()})
            </TouchButton>
          )
        )}
        {active.length === 0 && <EmptyState icon={PackagePlus} title="No brands yet" message="Brands are added on each product’s page in the admin app." />}
        {shown.length > 0 && <TouchGrid>{shown.map((brand) => counter(brand.id))}</TouchGrid>}
        <TouchButton wide icon={ChevronRight} disabled={!chosen.length} onClick={() => setStep('check')}>
          Next
        </TouchButton>
      </>,
      urlOrder ? back : () => setStep('supplier'),
    );
  }

  const save = async () => {
    const lines: DeliveryLine[] = chosen.map((brand) => ({
      brandId: brand.id,
      productId: brand.productId,
      packs: packs[brand.id],
      pricePerPack: order?.lines.find((line) => line.brandId === brand.id)?.pricePerPack ?? current.find((price) => price.brandId === brand.id)?.price ?? null,
    }));
    try {
      await create.mutateAsync({
        date: todayString(),
        supplierId,
        reference: reference.trim(),
        note: '',
        lines,
        ...lineIds(lines),
        receivedBy: member ? { staffId: member.id, name: member.name } : null,
      });
      if (order) await removeOrder.mutateAsync(order.id); // The list is done: the delivery is the record
    } catch {
      return; // The error message is shown automatically; stay here
    }
    toast.success(`Delivery from ${supplier?.name ?? 'the supplier'} recorded`);
    navigate(back);
  };

  return page(
    <>
      <p className="text-lg font-medium text-white">From {supplier?.name}, today</p>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {chosen.map((brand) => (
          <p key={brand.id} className="flex items-center justify-between gap-3 text-lg">
            <span className="min-w-0 truncate text-white">
              {productName(brand.productId)} — {brand.brand} <span className="text-sm text-accent-300">{brand.pack}</span>
            </span>
            <span className="shrink-0 font-bold text-white">× {packs[brand.id]}</span>
          </p>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-accent-200">Delivery note or invoice number (optional)</span>
        <Input value={reference} onChange={(e) => setReference(e.target.value)} />
      </label>
      <TouchButton wide icon={Check} onClick={save} disabled={create.isPending}>
        Save delivery
      </TouchButton>
    </>,
    () => setStep('brands'),
  );
}
