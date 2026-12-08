import { useParams } from 'react-router-dom';
import { CheckCheck, ListOrdered, WashingMachine } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchHooks } from '../../../hooks/batchHooks';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Washing, step 1 (James, 2026-12-07), like Inspection's: Counted batches (by work order; sending them
// into the wash queues from a batch), and Machines: each washer with what's running and its queue (2026-12-08).
export default function WashingStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const counted = batchHooks.useWithStatus('counted');
  const queued = batchHooks.useWithStatus('wash-queue');
  const batches = counted.data ?? [];
  const orders = new Set(batches.map((batch) => batch.workOrderId)).size;
  const batchWord = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;

  return (
    <AppPage title="Washing" icon={WashingMachine} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Counted batches or machines?</p>}>
      <TouchGrid>
        <TouchCard
          to={`${base}/washing/counted`}
          title="Counted"
          subtitle={counted.isLoading ? 'Loading…' : batches.length ? `${batchWord(batches.length)} in ${plural(orders, 'order')}, ready to wash` : 'No counted batches'}
          icon={CheckCheck}
        />
        <TouchCard
          to={`${base}/washing/machines`}
          title="Machines"
          subtitle={queued.isLoading ? 'Loading…' : queued.data?.length ? `${batchWord(queued.data.length)} in the wash queues` : 'Washers and their queues'}
          icon={ListOrdered}
        />
      </TouchGrid>
    </AppPage>
  );
}
