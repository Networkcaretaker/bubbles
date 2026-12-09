import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ListOrdered, Package, PackageCheck } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchHooks } from '../../../hooks/batchHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { readyToPack } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Packing, step 1 (James, 2026-12-09): To pack (Ironed batches and Dried ones that need no ironing, by
// work order; from a batch: add to the packing queue) and the Packing queue (packages, labels, Complete → Ready).
export default function PackingStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const dried = batchHooks.useWithStatus('dried');
  const ironed = batchHooks.useWithStatus('ironed');
  const queued = batchHooks.useWithStatus('packing');
  const { data: services = [], isLoading: servicesLoading } = serviceHooks.useList();
  const batches = useMemo(() => {
    const serviceById = new Map(services.map((service) => [service.id, service]));
    return [...(dried.data ?? []), ...(ironed.data ?? [])].filter((batch) => readyToPack(batch, serviceById));
  }, [dried.data, ironed.data, services]);
  const orders = new Set(batches.map((batch) => batch.workOrderId)).size;
  const batchWord = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;
  const loading = dried.isLoading || ironed.isLoading || servicesLoading;

  return (
    <AppPage title="Packing" icon={Package} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Batches to pack or the packing queue?</p>}>
      <TouchGrid>
        <TouchCard
          to={`${base}/packing/to-pack`}
          title="To pack"
          subtitle={loading ? 'Loading…' : batches.length ? `${batchWord(batches.length)} in ${plural(orders, 'order')}, dried or ironed` : 'Nothing to pack'}
          icon={PackageCheck}
        />
        <TouchCard
          to={`${base}/packing/queue`}
          title="Packing queue"
          subtitle={queued.isLoading ? 'Loading…' : queued.data?.length ? `${batchWord(queued.data.length)} to pack` : 'Nothing in the queue'}
          icon={ListOrdered}
        />
      </TouchGrid>
    </AppPage>
  );
}
