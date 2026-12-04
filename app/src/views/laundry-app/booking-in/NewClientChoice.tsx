import { useParams } from 'react-router-dom';
import { Footprints, UserPlus } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';

// Booking In → New Order → New Client, step 1 (Feature Phase 9, James 2026-12-04): a new client (the wizard,
// ClientWizard.tsx) or a quick walk-in (WalkIn.tsx).
export default function NewClientChoice() {
  const { staffId } = useParams<{ staffId: string }>();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;

  return (
    <AppPage title="New Client" icon={UserPlus} subtitle={<p className="truncate text-xs font-medium text-accent-300">Client or walk-in?</p>} back={`${bookingIn}/new`}>
      <TouchGrid>
        <TouchCard to={`${bookingIn}/new-client/wizard`} title="New client" subtitle="A client with a job (villa, yacht…)" icon={UserPlus} />
        <TouchCard to={`${bookingIn}/new-client/walk-in`} title="New walk-in" subtitle="Just a name and phone" icon={Footprints} />
      </TouchGrid>
    </AppPage>
  );
}
