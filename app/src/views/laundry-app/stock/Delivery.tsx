import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronRight, PackagePlus, Store } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Avatar } from '../../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../../components/ui/States';
import { Input } from '../../../components/ui/Form';
import { supplierHooks } from '../../../hooks/supplierHooks';
import { deliveryHooks, productBrandHooks, supplierPriceHooks } from '../../../hooks/stockHooks';
import { productHooks } from '../../../hooks/washingHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { todayString } from '../../../functions/quote_functions';
import { currentPrices, lineIds, packLabel } from '../../../functions/stock_functions';
import { toast } from '../../../stores/toastStore';
import type { DeliveryLine } from '../../../types/stock_interface';

type Step = 'supplier' | 'brands' | 'check';
const STEP_LABEL: Record<Step, string> = { supplier: 'Step 1 of 3 · Supplier', brands: 'Step 2 of 3 · What came in', check: 'Step 3 of 3 · Check' };

// Laundry app → Delivery in (James, 2026-12-13): staff record products arriving. 1. the supplier; 2. how many packs of
// each brand (the brands the supplier has prices for first; the others behind "Other brands"); 3. check, an optional
// delivery note number, and Save. The prices come from the supplier's current prices (staff don't see them); the
// admin app can change them. Saved with today's date and who took it in.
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

  const [step, setStep] = useState<Step>('supplier');
  const [supplierId, setSupplierId] = useState('');
  const [packs, setPacks] = useState<Record<string, number>>({});
  const [showOthers, setShowOthers] = useState(false);
  const [reference, setReference] = useState('');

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
  const others = active.filter((brand) => !theirs.includes(brand));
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
                  if (entry.id !== supplierId) setPacks({});
                  setSupplierId(entry.id);
                  setShowOthers(false);
                  setStep('brands');
                }}
              />
            ))}
          </TouchGrid>
        </>
      ),
      home,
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
        {active.length === 0 && <EmptyState icon={PackagePlus} title="No brands yet" message="Brands are added on each product’s page in the admin app." />}
        {theirs.length > 0 && <TouchGrid>{theirs.map((brand) => counter(brand.id))}</TouchGrid>}
        {others.length > 0 &&
          (showOthers || theirs.length === 0 ? (
            <>
              {theirs.length > 0 && <p className="text-sm font-medium uppercase tracking-wider text-accent-300/80">Other brands</p>}
              <TouchGrid>{others.map((brand) => counter(brand.id))}</TouchGrid>
            </>
          ) : (
            <TouchButton variant="secondary" wide onClick={() => setShowOthers(true)}>
              Other brands ({others.length})
            </TouchButton>
          ))}
        <TouchButton wide icon={ChevronRight} disabled={!chosen.length} onClick={() => setStep('check')}>
          Next
        </TouchButton>
      </>,
      () => setStep('supplier'),
    );
  }

  const save = async () => {
    const lines: DeliveryLine[] = chosen.map((brand) => ({
      brandId: brand.id,
      productId: brand.productId,
      packs: packs[brand.id],
      pricePerPack: current.find((price) => price.brandId === brand.id)?.price ?? null,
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
    } catch {
      return; // The error message is shown automatically; stay here
    }
    toast.success(`Delivery from ${supplier?.name ?? 'the supplier'} recorded`);
    navigate(home);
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
