import { useParams } from 'react-router-dom';
import { Footprints, UserPlus } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';

// Booking In → New Order → New Client, step 1 (Feature Phase 9, James 2026-12-04): a new client (the wizard,
// ClientWizard.tsx) or a quick walk-in (WalkIn.tsx). Also Laundry app → Clients → Add client (from="clients", James
// 2026-12-06): the same choice at clients/new, and Back goes to the Clients list.
export default function NewClientChoice({ from = 'booking-in' }: { from?: 'booking-in' | 'clients' }) {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const here = from === 'clients' ? `${base}/clients/new` : `${base}/booking-in/new-client`;
  const back = from === 'clients' ? `${base}/clients` : `${base}/booking-in/new`;

  return (
    <AppPage title="New Client" icon={UserPlus} subtitle={<p className="truncate text-xs font-medium text-accent-300">Client or walk-in?</p>} back={back}>
      <TouchGrid>
        <TouchCard to={`${here}/wizard`} title="New client" subtitle="A client with a job (villa, yacht…)" icon={UserPlus} />
        <TouchCard to={`${here}/walk-in`} title="New walk-in" subtitle="Just a name and phone" icon={Footprints} />
      </TouchGrid>
    </AppPage>
  );
}
