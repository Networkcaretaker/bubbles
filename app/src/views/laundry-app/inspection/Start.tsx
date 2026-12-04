import { useParams } from 'react-router-dom';
import { PlayCircle, RotateCcw, SearchCheck } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { plural } from '../../../functions/shared_functions';

// Laundry app → Inspection, step 1 (Feature Phase 9, James 2026-12-04): start a new order (Received: nothing sorted
// yet) or continue one already started (Processing, with batches still at Sorting).
export default function InspectionStart() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const { data: orders, isLoading } = workOrderHooks.useActive();
  const received = (orders ?? []).filter((order) => order.status === 'received').length;
  const { data: sorting, isLoading: sortingLoading } = batchHooks.useSorting();
  const toSort = new Set((sorting ?? []).map((batch) => batch.workOrderId));
  const processing = (orders ?? []).filter((order) => order.status === 'processing' && toSort.has(order.id)).length;

  return (
    <AppPage title="Inspection" icon={SearchCheck} subtitle={<p className="truncate text-xs font-medium text-accent-300">New order or continue?</p>} back={base}>
      <TouchGrid>
        <TouchCard
          to={`${base}/inspection/new`}
          title="Start a new order"
          subtitle={isLoading ? 'Loading…' : received ? `${plural(received, 'order')} received, not started` : 'Nothing waiting'}
          icon={PlayCircle}
        />
        <TouchCard
          to={`${base}/inspection/continue`}
          title="Continue an order"
          subtitle={isLoading || sortingLoading ? 'Loading…' : processing ? `${plural(processing, 'order')} still being sorted` : 'Nothing being sorted'}
          icon={RotateCcw}
        />
      </TouchGrid>
    </AppPage>
  );
}
