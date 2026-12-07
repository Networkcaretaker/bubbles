import { useMemo, useState } from 'react';
import { Building2, UserPlus } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Avatar, Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { CLIENT_STATUS_TONES, clientStatusLabel, clientTypeLabel } from '../../../functions/client_functions';
import { matchesSearch } from '../../../lib/search';
import type { ClientStatus } from '../../../types/client_interface';
import { GroupTitle, SearchBox } from './Parts';
import { useRecordPath } from './useRecordPath';

// Only the clients we work with (James, 2026-12-06): Suspended and Inactive ones aren't listed
const ORDER: ClientStatus[] = ['active', 'prospect'];

// /laundry-app/{staffId}/clients: Active clients, then Prospects. Add client opens the New Client wizard (clients/new). A client opens
// its Client Jobs.
export default function AppClients() {
  const { back, here } = useRecordPath();
  const { data: clients, isLoading, error, refetch } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const jobCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) if (job.clientId && job.status !== 'inactive') counts.set(job.clientId, (counts.get(job.clientId) ?? 0) + 1);
    return counts;
  }, [jobs]);
  const shown = (clients ?? [])
    .filter((client) => ORDER.includes(client.status ?? 'active'))
    .filter((client) => matchesSearch(search, client.name, clientTypeLabel(client.clientType)))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AppPage
      title="Clients"
      icon={Building2}
      back={back}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose a client to see their jobs</p>}
      buttons={
        // Adding needs the staff member working (James, 2026-12-06): else the Timeclock popup
        <WorkOnly>
          <TouchButton to={`${here}/new`} icon={UserPlus}>
            Add client
          </TouchButton>
        </WorkOnly>
      }
    >
      <SearchBox value={search} onChange={setSearch} placeholder="Search clients…" />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Building2} title={search ? 'No clients match your search' : 'No clients yet'} />
      ) : (
        ORDER.map((status) => {
          const group = shown.filter((client) => (client.status ?? 'active') === status);
          if (!group.length) return null;
          return (
            <div key={status} className="space-y-3">
              <GroupTitle title={clientStatusLabel(status)} count={group.length} />
              <TileGrid>
                {group.map((client) => {
                  const count = jobCounts.get(client.id) ?? 0;
                  return (
                    <Tile
                      key={client.id}
                      to={`${here}/${client.id}`}
                      overline={clientTypeLabel(client.clientType)}
                      title={client.name}
                      subtitle={`${count} job${count === 1 ? '' : 's'}`}
                      avatar={<Avatar name={client.name} />}
                      badge={status !== 'active' ? <Badge tone={CLIENT_STATUS_TONES[status]}>{clientStatusLabel(status)}</Badge> : undefined}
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
