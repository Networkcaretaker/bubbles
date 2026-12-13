import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, ClipboardList, Trash2 } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../components/apps/Touch';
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
import type { WorkOrder } from '../../types/work_order_interface';
import { GroupTitle } from '../laundry-app/records/Parts';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

const handedOverDay = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// /client-app/{clientId}/jobs/{jobId} (James, 2026-12-13): every work order of one of the client's jobs. Active ones
// first (soonest due first), then completed ones (newest first). An order opens the same page as the Laundry Tracker.
// A Pending job (new, no orders yet) can be deleted by the client; once it's in use it can't.
export default function ClientJobOrders() {
  const { clientId, jobId } = useParams<{ clientId: string; jobId: string }>();
  const { data: client } = clientHooks.useOne(clientId);
  const { data: job, isLoading: jobLoading } = clientJobHooks.useOne(jobId);
  const { data: orders, isLoading, error, refetch } = workOrderHooks.useForClientJob(jobId);
  const removeJob = clientJobHooks.useRemove();
  const navigate = useNavigate();
  const jobs = `/client-app/${clientId}/jobs`;

  const all = orders ?? [];
  const active = all.filter(isActiveWorkOrder).sort(byDueDate);
  const completed = all
    .filter((order) => !isActiveWorkOrder(order))
    .sort((a, b) => (b.dateHandedOver ?? '').localeCompare(a.dateHandedOver ?? '') || (b.number ?? 0) - (a.number ?? 0));

  const card = (order: WorkOrder) => (
    <TouchCard
      key={order.id}
      to={`/client-app/${clientId}/jobs/${jobId}/orders/${order.id}`}
      title={workOrderNumber(order)}
      subtitle={
        isActiveWorkOrder(order)
          ? order.dueDate
            ? `Due ${formatDueDate(order.dueDate)}`
            : undefined
          : order.dateHandedOver
            ? `${workOrderStatusLabel(order.status)} ${handedOverDay(order.dateHandedOver)}`
            : undefined
      }
      icon={ClipboardList}
      badge={<Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>}
    />
  );

  const deleteJob = async () => {
    if (!job) return;
    const confirmed = await confirmDialog({
      title: `Delete ${job.name}?`,
      message: 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeJob.mutateAsync(job.id); // Refused if a work order already uses it
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${job.name} deleted`);
    navigate(jobs, { replace: true });
  };

  return (
    <AppPage
      title={job ? workOrderName(job, client?.name) : 'Client Job'}
      icon={Briefcase}
      back={jobs}
      buttons={
        job?.status === 'pending' &&
        job.clientId === clientId && (
          <TouchButton onClick={deleteJob} icon={Trash2} variant="secondary" disabled={removeJob.isPending}>
            {removeJob.isPending ? 'Deleting…' : 'Delete job'}
          </TouchButton>
        )
      }
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{job?.status === 'pending' ? 'Pending: waiting for its first order' : 'Its work orders'}</p>}
    >
      {isLoading || jobLoading ? (
        <LoadingState />
      ) : error || !job || job.clientId !== clientId ? (
        <ErrorState message={error?.message ?? 'Job not found.'} onRetry={() => refetch()} />
      ) : !all.length ? (
        <EmptyState icon={ClipboardList} title="No work orders for this job yet" />
      ) : (
        <>
          {active.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="Active" count={active.length} />
              <TouchGrid>{active.map(card)}</TouchGrid>
            </div>
          )}
          {completed.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="Completed" count={completed.length} />
              <TouchGrid>{completed.map(card)}</TouchGrid>
            </div>
          )}
        </>
      )}
    </AppPage>
  );
}
