import { useParams } from 'react-router-dom';
import { CheckCheck, ListOrdered, WashingMachine } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchHooks } from '../../../hooks/batchHooks';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Washing, step 1 (James, 2026-12-07), like Inspection's: Counted batches (by work order; sending them
// into the wash queues comes next), and Machines: each washing machine with the batches queued for it (placeholder
// until the queues are built).
export default function WashingStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const counted = batchHooks.useWithStatus('counted');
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
        <TouchCard title="Machines" subtitle="Washing machines and their queues" icon={ListOrdered} soon />
      </TouchGrid>
    </AppPage>
  );
}
