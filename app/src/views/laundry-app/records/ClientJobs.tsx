import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Briefcase, BriefcaseBusiness } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientJobStatusLabel, JOB_STATUS_TONES } from '../../../functions/client_functions';
import { matchesSearch } from '../../../lib/search';
import type { ClientJobStatus } from '../../../types/client_job_interface';
import { JobIcon } from '../../client-jobs/Card';
import { GroupTitle, SearchBox } from './Parts';
import { useRecordPath } from './useRecordPath';

const ORDER: ClientJobStatus[] = ['active', 'pending', 'silent', 'inactive'];

// Client Jobs, in groups by status: one client's (clients/{clientId}: every job, Inactive last), or from the menu
// (client-jobs) every client's jobs that are in use (Active, Pending, Silent; not Inactive). A job opens its work orders.
export default function AppClientJobs() {
  const { clientId } = useParams<{ clientId?: string }>();
  const { back, here } = useRecordPath();
  const forClient = clientJobHooks.useForClient(clientId);
  const all = clientJobHooks.useList({ enabled: !clientId });
  const { data: clients = [] } = clientHooks.useList();
  const { data: activeOrders = [] } = workOrderHooks.useActive();
  const [search, setSearch] = useState('');
  const { data: jobs, isLoading, error, refetch } = clientId ? forClient : all;

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const orderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of activeOrders) counts.set(order.clientJobId, (counts.get(order.clientJobId) ?? 0) + 1);
    return counts;
  }, [activeOrders]);

  const shown = (jobs ?? [])
    .filter((job) => clientId || job.status !== 'inactive')
    .filter((job) => matchesSearch(search, job.name, clientNames.get(job.clientId ?? '')))
    .sort((a, b) => a.name.localeCompare(b.name));
  const clientName = clientId ? clientNames.get(clientId) : undefined;

  return (
    <AppPage
      title={clientId ? (clientName ?? 'Client Jobs') : 'Client Jobs'}
      icon={Briefcase}
      back={back}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{clientId ? 'Their Client Jobs: choose one to see its work orders' : 'Jobs in use, every client'}</p>}
      buttons={
        // A client's page: add a job (James, 2026-12-06: a Prospect has none yet; the first makes them Active)
        // Adding needs the staff member working, else the Timeclock popup
        clientId && (
          <WorkOnly>
            <TouchButton to={`${here}/new-job`} icon={BriefcaseBusiness}>
              Add a job
            </TouchButton>
          </WorkOnly>
        )
      }
    >
      {(jobs ?? []).length > 0 && <SearchBox value={search} onChange={setSearch} placeholder={clientId ? 'Search jobs…' : 'Search jobs or clients…'} />}
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState
          icon={Briefcase}
          title={search ? 'No jobs match your search' : 'No Client Jobs yet'}
          message={!search && clientId ? 'Add their villa, yacht or property with Add a job. The first job makes a Prospect an Active client.' : undefined}
        />
      ) : (
        ORDER.map((status) => {
          const group = shown.filter((job) => job.status === status);
          if (!group.length) return null;
          return (
            <div key={status} className="space-y-3">
              <GroupTitle title={clientJobStatusLabel(status)} count={group.length} />
              <TileGrid>
                {group.map((job) => {
                  const count = orderCounts.get(job.id) ?? 0;
                  return (
                    <Tile
                      key={job.id}
                      to={clientId ? `${here}/jobs/${job.id}` : `${here}/${job.id}`}
                      overline={clientId ? undefined : clientNames.get(job.clientId ?? '')}
                      title={job.name}
                      subtitle={count ? `${count} active order${count === 1 ? '' : 's'}` : 'No active orders'}
                      avatar={<JobIcon job={job} />}
                      badge={status !== 'active' ? <Badge tone={JOB_STATUS_TONES[status]}>{clientJobStatusLabel(status)}</Badge> : undefined}
                    />
                  );
                })}
              </TileGrid>
            </div>
          );
        })
      )}
    </AppPage>
  );
}
