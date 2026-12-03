import { useParams } from 'react-router-dom';
import { Briefcase, LayoutDashboard } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks } from '../../hooks/clientHooks';
import { greeting } from '../../functions/shared_functions';

// /client-app/{clientId} (Feature Phase 9): the client's dashboard. A welcome for now; features come later.
export default function ClientDashboard() {
  const { clientId } = useParams<{ clientId: string }>();
  const { data: client, isLoading, error, refetch } = clientHooks.useOne(clientId);

  return (
    <AppPage title="Dashboard" icon={LayoutDashboard} subtitle={client && <p className="truncate text-xs font-medium text-accent-300">{client.name}</p>}>
      {isLoading ? (
        <LoadingState />
      ) : error || !client ? (
        <ErrorState message={error?.message ?? 'Client not found.'} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-6">
            <p className="text-sm font-medium text-accent-300">{greeting()}</p>
            <p className="text-3xl font-bold text-white">Welcome, {client.name}</p>
            <p className="mt-2 text-accent-100">This is your laundry app. Soon you’ll be able to follow your jobs and orders here.</p>
          </div>
          <TouchGrid>
            <TouchCard title="Client Jobs" subtitle="Your jobs and their orders" icon={Briefcase} soon />
          </TouchGrid>
        </>
      )}
    </AppPage>
  );
}
