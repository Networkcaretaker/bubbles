import { useParams } from 'react-router-dom';
import { ListOrdered, Shirt, Sparkles, Wind } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchHooks } from '../../../hooks/batchHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Drying, step 1 (James, 2026-12-08), like Washing's: Washed batches (by work order; from a batch: split,
// add to a drying queue or hang dry), Machines (each dryer with what's running and its queue) and Hang drying.
export default function DryingStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const washed = batchHooks.useWithStatus('washed');
  const queued = batchHooks.useWithStatus('dry-queue');
  const { data: running = [], isLoading: runningLoading } = processStepHooks.useRunning();
  const batches = washed.data ?? [];
  const orders = new Set(batches.map((batch) => batch.workOrderId)).size;
  const hanging = new Set(running.filter((step) => step.type === 'hang-dry').flatMap((step) => step.batchIds)).size;
  const batchWord = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;

  return (
    <AppPage title="Drying" icon={Wind} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Washed batches, machines or hang drying?</p>}>
      <TouchGrid>
        <TouchCard
          to={`${base}/drying/washed`}
          title="Washed"
          subtitle={washed.isLoading ? 'Loading…' : batches.length ? `${batchWord(batches.length)} in ${plural(orders, 'order')}, ready to dry` : 'No washed batches'}
          icon={Sparkles}
        />
        <TouchCard
          to={`${base}/drying/machines`}
          title="Machines"
          subtitle={queued.isLoading ? 'Loading…' : queued.data?.length ? `${batchWord(queued.data.length)} in the dry queues` : 'Dryers and their queues'}
          icon={ListOrdered}
        />
        <TouchCard
          to={`${base}/drying/hang`}
          title="Hang drying"
          subtitle={runningLoading ? 'Loading…' : hanging ? `${batchWord(hanging)} hanging` : 'Nothing hanging'}
          icon={Shirt}
        />
      </TouchGrid>
    </AppPage>
  );
}
