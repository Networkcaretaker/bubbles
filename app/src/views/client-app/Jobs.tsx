import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Briefcase, Plus } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { isActiveWorkOrder, workOrderName } from '../../functions/work_order_functions';
import { plural } from '../../functions/shared_functions';
import type { ClientJob } from '../../types/client_job_interface';
import { JobIcon } from '../client-jobs/Card';
import { GroupTitle } from '../laundry-app/records/Parts';

// /client-app/{clientId}/jobs (James, 2026-12-13): the client's jobs, A–Z, in groups: Pending (new, no orders yet: the
// client can delete these), with active orders (orders with us now), and without. A job opens all its work orders.
// New job adds one (NewJob.tsx).
export default function ClientAppJobs() {
  const { clientId } = useParams<{ clientId: string }>();
  const { data: client } = clientHooks.useOne(clientId);
  const { data: jobs, isLoading, error, refetch } = clientJobHooks.useForClient(clientId);
  const { data: orders = [] } = workOrderHooks.useForClient(clientId);

  const activeByJob = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders.filter(isActiveWorkOrder)) counts.set(order.clientJobId, (counts.get(order.clientJobId) ?? 0) + 1);
    return counts;
  }, [orders]);

  const sorted = [...(jobs ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const pending = sorted.filter((job) => job.status === 'pending');
  const others = sorted.filter((job) => job.status !== 'pending');
  const withActive = others.filter((job) => activeByJob.has(job.id));
  const without = others.filter((job) => !activeByJob.has(job.id));

  const card = (job: ClientJob) => {
    const active = activeByJob.get(job.id) ?? 0;
    return (
      <TouchCard
        key={job.id}
        to={`/client-app/${clientId}/jobs/${job.id}`}
        title={workOrderName(job, client?.name)}
        subtitle={job.status === 'pending' ? 'New, waiting for its first order' : active ? plural(active, 'active order') : 'No orders with us right now'}
        avatar={<JobIcon job={job} />}
      />
    );
  };

  return (
    <AppPage
      title="Client Jobs"
      icon={Briefcase}
      back={`/client-app/${clientId}`}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{client?.name ?? 'Your jobs'}</p>}
      buttons={
        <TouchButton to={`/client-app/${clientId}/jobs/new`} icon={Plus}>
          New job
        </TouchButton>
      }
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !sorted.length ? (
        <EmptyState icon={Briefcase} title="No jobs yet" />
      ) : (
        <>
          {pending.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="Pending" count={pending.length} />
              <TouchGrid>{pending.map(card)}</TouchGrid>
            </div>
          )}
          {withActive.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="With active orders" count={withActive.length} />
              <TouchGrid>{withActive.map(card)}</TouchGrid>
            </div>
          )}
          {without.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="No active orders" count={without.length} />
              <TouchGrid>{without.map(card)}</TouchGrid>
            </div>
          )}
        </>
      )}
    </AppPage>
  );
}
