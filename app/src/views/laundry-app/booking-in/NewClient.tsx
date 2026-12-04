import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Users } from 'lucide-react';
import { AppPage, TileGrid, TouchButton } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Avatar } from '../../../components/ui/Badge';
import { Input } from '../../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks } from '../../../hooks/clientHooks';
import { matchesSearch } from '../../../lib/search';

// Booking In → New Order, step 1 (Feature Phase 9, James 2026-12-04): choose the client. Active clients, A–Z.
// New Client: a new client (wizard, with their first job) or a walk-in (placeholder): NewClientChoice.tsx.
export default function NewOrderClient() {
  const { staffId } = useParams<{ staffId: string }>();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;
  const { data: clients, isLoading, error, refetch } = clientHooks.useList();
  const [search, setSearch] = useState('');

  const shown = (clients ?? [])
    .filter((client) => client.status === 'active' && matchesSearch(search, client.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AppPage
      title="New Order"
      icon={Users}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 1 · Choose the client</p>}
      back={bookingIn}
      buttons={<TouchButton icon={Plus} to={`${bookingIn}/new-client`}>New Client</TouchButton>}
    >
      <Input type="search" placeholder="Search clients…" value={search} onChange={(e) => setSearch(e.target.value)} className="py-3 text-base" />
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={Users} title={search ? 'No active clients match your search' : 'No active clients yet'} />
      ) : (
        <TileGrid>
          {shown.map((client) => (
            <Tile key={client.id} to={`${bookingIn}/new/${client.id}`} title={client.name} avatar={<Avatar name={client.name} />} />
          ))}
        </TileGrid>
      )}
    </AppPage>
  );
}
