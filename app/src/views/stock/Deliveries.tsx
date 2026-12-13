import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, PackagePlus, Trash2 } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { deliveryHooks, productBrandHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { supplierHooks } from '../../hooks/supplierHooks';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { StockDelivery } from '../../types/stock_interface';
import { DeliveryForm } from './DeliveryForm';

// Stock → Deliveries (James, 2026-12-13): record a delivery, and the deliveries so far, newest first
export default function Deliveries() {
  const navigate = useNavigate();
  const deliveries = deliveryHooks.useList();
  const { data: suppliers = [] } = supplierHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const remove = deliveryHooks.useRemove();
  const [recording, setRecording] = useState(false);

  const supplierName = (id: string) => suppliers.find((supplier) => supplier.id === id)?.name ?? 'Deleted supplier';
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const packName = (id: string) => {
    const brand = brands.find((entry) => entry.id === id);
    return brand ? `${brand.pack || 'Pack'} (${brand.brand})` : 'Deleted brand';
  };
  const total = (delivery: StockDelivery) => delivery.lines.reduce((sum, line) => sum + (line.pricePerPack ?? 0) * line.packs, 0);

  const deleteDelivery = async (delivery: StockDelivery) => {
    const confirmed = await confirmDialog({
      title: `Delete the delivery from ${supplierName(delivery.supplierId)} of ${formatDay(delivery.date)}?`,
      message: 'Its stock comes off again. Prices saved from it are kept.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(delivery.id);
    } catch {
      return;
    }
    toast.success('Delivery deleted');
  };

  return (
    <Page
      title="Deliveries"
      icon={PackagePlus}
      actions={
        <>
          <IconButton icon={PackagePlus} label="Record a delivery" active={recording} onClick={() => setRecording(!recording)} />
          <IconButton icon={ArrowLeft} label="Back to stock" onClick={() => navigate('/stock')} />
        </>
      }
    >
      {recording && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">Record a delivery</p>
            <DeliveryForm onDone={() => setRecording(false)} />
          </div>
        </Panel>
      )}
      {deliveries.isLoading && <LoadingState />}
      {deliveries.error && <ErrorState message={deliveries.error.message} onRetry={() => deliveries.refetch()} />}
      {deliveries.data && (
        <Section title={`Deliveries${deliveries.data.length ? ` (${deliveries.data.length})` : ''}`}>
          {deliveries.data.length === 0 && <p className="text-muted-300">No deliveries yet. Record one with the box button at the top.</p>}
          {deliveries.data.map((delivery) => (
            <div key={delivery.id} className="flex items-start gap-2 border-l-2 border-accent-400 pl-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white">
                  {formatDay(delivery.date)} ·{' '}
                  <Link to={`/suppliers/${delivery.supplierId}`} className="hover:text-accent-300">
                    {supplierName(delivery.supplierId)}
                  </Link>
                  {delivery.reference && <span className="font-normal text-muted-300"> · {delivery.reference}</span>}
                </p>
                {delivery.lines.map((line, index) => (
                  <p key={`${line.brandId}-${index}`} className="text-xs text-accent-200">
                    <Link to={`/products/${line.productId}`} className="text-white hover:text-accent-300">
                      {productName(line.productId)}
                    </Link>{' '}
                    {packName(line.brandId)} × {line.packs}
                    {line.pricePerPack !== null && ` at ${formatEuro(line.pricePerPack)}`}
                  </p>
                ))}
                <p className="text-xs text-muted-300">
                  {[total(delivery) > 0 && `${formatEuro(total(delivery))} without IVA`, delivery.receivedBy && `Taken in by ${delivery.receivedBy.name}`, delivery.note].filter(Boolean).join(' · ')}
                </p>
              </div>
              <IconButton icon={Trash2} label="Delete this delivery" onClick={() => deleteDelivery(delivery)} disabled={remove.isPending} />
            </div>
          ))}
        </Section>
      )}
    </Page>
  );
}
