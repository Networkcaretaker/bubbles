import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ClipboardList, FilePlus } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { isHandedOver, WORK_ORDER_STATUS_OPTIONS, WORK_ORDER_STATUS_TONES, workOrderName, workOrderNumber, workOrderStatusLabel } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import type { WorkOrder } from '../../../types/work_order_interface';
import { JobIcon } from '../../client-jobs/Card';
import { DueCountdown } from '../inspection/Parts';
import { GroupTitle, SearchBox } from './Parts';
import { useRecordPath } from './useRecordPath';

const ACTIVE = WORK_ORDER_STATUS_OPTIONS.filter((option) => !isHandedOver(option.value));

// Work orders, in groups by status (Scheduled → Out for delivery), soonest due first: one Client Job's (…/jobs/{jobId}
// or client-jobs/{jobId}: also the ones handed over, newest first), or from the menu (work-orders) every active one.
// An order opens its batches; a Scheduled one opens in Booking In step 2 instead (James, 2026-12-06).
export default function AppWorkOrders() {
  const { jobId } = useParams<{ jobId?: string }>();
  const { base, back, here } = useRecordPath();
  const forJob = workOrderHooks.useForClientJob(jobId);
  const active = workOrderHooks.useActive({ enabled: !jobId });
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');
  const { data: orders, isLoading, error, refetch } = jobId ? forJob : active;

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const job = jobId ? jobById.get(jobId) : undefined;
  const nameOf = (order: WorkOrder) => workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId));

  const shown = (orders ?? []).filter((order) => matchesSearch(search, workOrderNumber(order), order.reference, nameOf(order), clientNames.get(order.clientId)));
  const handedOver = shown
    .filter((order) => isHandedOver(order.status))
    .sort((a, b) => (b.dateHandedOver ?? '').localeCompare(a.dateHandedOver ?? '') || (b.number ?? 0) - (a.number ?? 0));

  // Opening an order needs the staff member working (James, 2026-12-06): else the Timeclock popup
  const tile = (order: WorkOrder) => (
    <WorkOnly key={order.id}>
      <Tile
        // A Scheduled order has no batches yet: it opens in Booking In, step 2 (James, 2026-12-06)
        to={order.status === 'scheduled' ? `${base}/booking-in/${order.id}` : jobId ? `${here}/orders/${order.id}` : `${here}/${order.id}`}
        overline={jobId ? undefined : clientNames.get(order.clientId)}
        title={jobId ? workOrderNumber(order) : nameOf(order)}
        subtitle={jobId ? order.reference : `${workOrderNumber(order)} · ${order.reference}`}
        avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
        badge={isHandedOver(order.status) ? <Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge> : <DueCountdown order={order} />}
      />
    </WorkOnly>
  );

  return (
    <AppPage
      title={job ? workOrderName(job, clientNames.get(job.clientId ?? '')) : 'Work Orders'}
      icon={ClipboardList}
      back={back}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{jobId ? 'Its work orders: choose one to see its batches' : 'Active work orders, every client'}</p>}
      buttons={
        // New work order (James, 2026-12-06): a job's page goes to Booking In's New Order step 3 for that job (new or
        // clone); the main list opens Booking In's New Order page, which starts by choosing the client. Needs the
        // staff member working, else the Timeclock popup
        <WorkOnly>
          {jobId ? (
            job?.clientId && (
              <TouchButton to={`${base}/booking-in/new/${job.clientId}/${job.id}`} icon={FilePlus}>
                New work order
              </TouchButton>
            )
          ) : (
            <TouchButton to={`${base}/booking-in/new`} icon={FilePlus}>
              New work order
            </TouchButton>
          )}
        </WorkOnly>
      }
    >
      <SearchBox value={search} onChange={setSearch} placeholder={jobId ? 'Search WO number…' : 'Search client, job or WO number…'} />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={ClipboardList} title={search ? 'No work orders match your search' : jobId ? 'No work orders for this job yet' : 'No active work orders'} />
      ) : (
        <>
          {ACTIVE.map(({ value, label }) => {
            const group = shown.filter((order) => order.status === value).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
            if (!group.length) return null;
            return (
              <div key={value} className="space-y-3">
                <GroupTitle title={label} count={group.length} />
                <TileGrid>{group.map(tile)}</TileGrid>
              </div>
            );
          })}
          {handedOver.length > 0 && (
            <div className="space-y-3">
              <GroupTitle title="Handed over" count={handedOver.length} />
              <TileGrid>{handedOver.map(tile)}</TileGrid>
            </div>
          )}
        </>
      )}
    </AppPage>
  );
}
