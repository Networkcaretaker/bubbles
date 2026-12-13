import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import {
  byDueDate,
  formatDueDate,
  isActiveWorkOrder,
  WORK_ORDER_STATUS_TONES,
  workOrderName,
  workOrderNumber,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';

// /client-app/{clientId}/tracker (James, 2026-12-13): Laundry Tracker, the client's active work orders with their
// status, soonest due first. An order opens its progress and the items counted.
export default function ClientTracker() {
  const { clientId } = useParams<{ clientId: string }>();
  const { data: client } = clientHooks.useOne(clientId);
  const { data: jobs = [] } = clientJobHooks.useForClient(clientId);
  const { data: orders, isLoading, error, refetch } = workOrderHooks.useForClient(clientId);

  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const active = (orders ?? []).filter(isActiveWorkOrder).sort(byDueDate);

  return (
    <AppPage
      title="Laundry Tracker"
      icon={MapPin}
      back={`/client-app/${clientId}`}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{client?.name ?? 'Your orders'}</p>}
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !active.length ? (
        <EmptyState icon={MapPin} title="No orders with us right now" />
      ) : (
        <TouchGrid>
          {active.map((order) => (
            <TouchCard
              key={order.id}
              to={`/client-app/${clientId}/tracker/${order.id}`}
              title={workOrderName(jobById.get(order.clientJobId), client?.name)}
              subtitle={`${workOrderNumber(order)}${order.dueDate ? ` · Due ${formatDueDate(order.dueDate)}` : ''}`}
              icon={MapPin}
              badge={<Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>}
            />
          ))}
        </TouchGrid>
      )}
    </AppPage>
  );
}
