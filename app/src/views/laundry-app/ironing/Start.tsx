import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ListOrdered, Shirt, Wind } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchHooks } from '../../../hooks/batchHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { needsIroning } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Ironing, step 1 (James, 2026-12-08), like Washing's and Drying's: Dried batches (by work order; from a
// batch: split or add to an ironing queue) and Machines (each roller or hand iron with what's running and its queue).
export default function IroningStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const dried = batchHooks.useWithStatus('dried');
  const queued = batchHooks.useWithStatus('iron-queue');
  const { data: services = [], isLoading: servicesLoading } = serviceHooks.useList();
  // Only the dried batches that need ironing (James, 2026-12-09); the rest go to Packing
  const batches = useMemo(() => {
    const serviceById = new Map(services.map((service) => [service.id, service]));
    return (dried.data ?? []).filter((batch) => needsIroning(batch, serviceById));
  }, [dried.data, services]);
  const orders = new Set(batches.map((batch) => batch.workOrderId)).size;
  const batchWord = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;

  return (
    <AppPage title="Ironing" icon={Shirt} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Dried batches or irons?</p>}>
      <TouchGrid>
        <TouchCard
          to={`${base}/ironing/dried`}
          title="Dried"
          subtitle={dried.isLoading || servicesLoading ? 'Loading…' : batches.length ? `${batchWord(batches.length)} in ${plural(orders, 'order')}, ready to iron` : 'No dried batches to iron'}
          icon={Wind}
        />
        <TouchCard
          to={`${base}/ironing/machines`}
          title="Machines"
          subtitle={queued.isLoading ? 'Loading…' : queued.data?.length ? `${batchWord(queued.data.length)} in the ironing queues` : 'Irons and their queues'}
          icon={ListOrdered}
        />
      </TouchGrid>
    </AppPage>
  );
}
