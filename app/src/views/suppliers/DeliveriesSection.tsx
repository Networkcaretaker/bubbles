import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { deliveryHooks, productBrandHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import type { Supplier } from '../../types/supplier_interface';
import { DeliveryForm } from '../stock/DeliveryForm';

// Deliveries from a supplier (James, 2026-12-13), newest first, and + to record one. Deleting is on the Stock page.
export function DeliveriesSection({ supplier }: { supplier: Supplier }) {
  const { data: deliveries = [] } = deliveryHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const [adding, setAdding] = useState(false);

  const mine = deliveries.filter((delivery) => delivery.supplierId === supplier.id);
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const brandName = (id: string) => brands.find((brand) => brand.id === id)?.brand ?? 'Deleted brand';

  return (
    <Section
      title={`Deliveries${mine.length ? ` (${mine.length})` : ''}`}
      actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'Record a delivery'} active={adding} onClick={() => setAdding(!adding)} />}
    >
      {adding && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <DeliveryForm supplierId={supplier.id} onDone={() => setAdding(false)} />
        </div>
      )}
      {mine.length === 0 && !adding && <p className="text-muted-300">No deliveries from them yet.</p>}
      {mine.slice(0, 20).map((delivery) => {
        const total = delivery.lines.reduce((sum, line) => sum + (line.pricePerPack ?? 0) * line.packs, 0);
        return (
          <div key={delivery.id} className="border-l-2 border-accent-400 pl-3">
            <p className="font-bold text-white">
              {formatDay(delivery.date)}
              {delivery.reference && <span className="font-normal text-muted-300"> · {delivery.reference}</span>}
              {total > 0 && <span className="font-normal text-accent-200"> · {formatEuro(total)}</span>}
            </p>
            <p className="text-xs text-accent-200">{delivery.lines.map((line) => `${productName(line.productId)} — ${brandName(line.brandId)} × ${line.packs}`).join(' · ')}</p>
            {delivery.receivedBy && <p className="text-xs text-muted-300">Taken in by {delivery.receivedBy.name}</p>}
          </div>
        );
      })}
    </Section>
  );
}
