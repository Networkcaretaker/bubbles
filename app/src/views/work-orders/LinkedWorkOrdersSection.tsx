import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { Client } from '../../types/client_interface';
import type { ClientJob } from '../../types/client_job_interface';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { Select } from '../../components/ui/Form';
import { ErrorState, Spinner } from '../../components/ui/States';
import { formatIcon } from '../../functions/shared_functions';
import {
  STATUS_FILTER_OPTIONS,
  WORK_ORDER_STATUS_TONES,
  dueState,
  formatDueDate,
  matchesStatusFilter,
  workOrderName,
  workOrderNumber,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientJobHooks } from '../../hooks/clientHooks';
import { DueBadge } from './DueBadge';

type LinkedWorkOrdersProps =
  | { kind: 'client'; client: Client } // All the client's jobs
  | { kind: 'client-job'; job: ClientJob; clientName?: string };

// Work orders on the Client and Client Job pages. Shows the active ones (not handed back yet) unless the filter
// is changed. + opens the New Work Order form with the client (and job) already chosen.
export default function LinkedWorkOrdersSection(props: LinkedWorkOrdersProps) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('active');

  const forClient = workOrderHooks.useForClient(props.kind === 'client' ? props.client.id : undefined);
  const forJob = workOrderHooks.useForClientJob(props.kind === 'client-job' ? props.job.id : undefined);
  const linked = props.kind === 'client' ? forClient : forJob;

  // On the Client page each order shows which of the client's jobs it's for
  const { data: clientJobs = [] } = clientJobHooks.useForClient(props.kind === 'client' ? props.client.id : undefined);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const all = linked.data ?? [];
  const shown = all.filter((order) => matchesStatusFilter(order, filter));
  const activeCount = all.filter((order) => matchesStatusFilter(order, 'active')).length;

  const newOrderLink =
    props.kind === 'client'
      ? `/work-orders?new=1&clientId=${props.client.id}`
      : `/work-orders?new=1&clientId=${props.job.clientId ?? ''}&clientJobId=${props.job.id}`;

  return (
    <Section
      title={`Work Orders${activeCount ? ` (${activeCount} active)` : ''}`}
      actions={<IconButton icon={Plus} label="New work order" onClick={() => navigate(newOrderLink)} />}
    >
      {all.length > 0 && <Select placeholder="All" options={STATUS_FILTER_OPTIONS} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Show work orders" />}

      {linked.isLoading && <Spinner className="h-5 w-5" />}
      {linked.error && <ErrorState message={linked.error.message} onRetry={() => linked.refetch()} />}
      {!linked.isLoading && !linked.error && all.length === 0 && <p className="text-muted-300">No work orders yet. Use + to book one.</p>}
      {all.length > 0 && shown.length === 0 && (
        <p className="text-muted-300">{filter === 'active' ? 'Nothing active: all handed back.' : 'No work orders match.'}</p>
      )}

      {shown.map((order) => {
        const job = props.kind === 'client' ? jobById.get(order.clientJobId) : props.job;
        const clientName = props.kind === 'client' ? props.client.name : props.clientName;
        return (
          <Link
            key={order.id}
            to={`/work-orders/${order.id}`}
            className="flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3 hover:text-accent-300"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {workOrderNumber(order)}
                {props.kind === 'client' && job && ` · ${formatIcon(job.jobType)} ${workOrderName(job, clientName)}`}
              </span>
              <span className="block truncate text-xs text-muted-300">Due {formatDueDate(order.dueDate)}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>
              <DueBadge state={dueState(order)} />
            </span>
          </Link>
        );
      })}
    </Section>
  );
}
