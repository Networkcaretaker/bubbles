import { useState } from 'react';
import { Users } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { Avatar } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks } from '../../hooks/clientHooks';
import { matchesSearch } from '../../lib/search';

// Apps → Client App (Feature Phase 9): pick the client to open the app as. Active clients only for now (James,
// 2026-12-03), A–Z.
// When the client app has its own logins, a client login skips this and opens its own client.
export default function ClientPicker() {
  const { data: clients, isLoading, error, refetch } = clientHooks.useList();
  const [search, setSearch] = useState('');

  const shown = (clients ?? [])
    .filter((client) => client.status === 'active' && matchesSearch(search, client.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AppPage title="Client app" icon={Users} subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose a client to open the app as</p>}>
      <Input type="search" placeholder="Search clients…" value={search} onChange={(e) => setSearch(e.target.value)} className="py-3 text-base" />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Users} title={search ? 'No active clients match your search' : 'No active clients yet'} />
      ) : (
        <TouchGrid>
          {shown.map((client) => (
            <TouchCard
              key={client.id}
              to={`/client-app/${client.id}`}
              title={client.name}
              avatar={<Avatar name={client.name} />}
            />
          ))}
        </TouchGrid>
      )}
    </AppPage>
  );
}
