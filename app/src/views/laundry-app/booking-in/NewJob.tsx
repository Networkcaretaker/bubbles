import { useParams } from 'react-router-dom';
import { Briefcase, Plus } from 'lucide-react';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { JobIcon } from '../../client-jobs/Card';

// Booking In → New Order, step 2 (Feature Phase 9, James 2026-12-04): choose the client's job. Every job except
// Inactive ones, A–Z. New Job adds one (NewJobForm.tsx).
export default function NewOrderJob() {
  const { staffId, clientId } = useParams<{ staffId: string; clientId: string }>();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;
  const { data: client } = clientHooks.useOne(clientId);
  const { data: jobs, isLoading, error, refetch } = clientJobHooks.useForClient(clientId);

  const shown = (jobs ?? []).filter((job) => job.status !== 'inactive').sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AppPage
      title="New Order"
      icon={Briefcase}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 2 · {client ? `Choose ${client.name}’s job` : 'Choose the job'}</p>}
      back={`${bookingIn}/new`}
      buttons={<TouchButton icon={Plus} to={`${bookingIn}/new/${clientId}/new-job`}>New Job</TouchButton>}
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Briefcase} title="This client has no jobs yet" />
      ) : (
        <TileGrid>
          {shown.map((job) => (
            <Tile key={job.id} to={`${bookingIn}/new/${clientId}/${job.id}`} overline={client?.name} title={job.name} avatar={<JobIcon job={job} />} />
          ))}
        </TileGrid>
      )}
    </AppPage>
  );
}
