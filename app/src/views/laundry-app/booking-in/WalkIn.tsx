import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Footprints } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { clientHooks } from '../../../hooks/clientHooks';
import { toast } from '../../../stores/toastStore';

// Booking In → New Order → New Client → New walk-in (Feature Phase 9, James 2026-12-04): a quick walk-in, as in the
// admin New Work Order form. Name (required) and phone (optional) add the client (Individual, Active) and its
// "General" Client Job together. The walk-in is here with the laundry, so it goes on to the New Order wizard at step 5
// with Drop-off now already chosen.
export default function WalkIn() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;
  const quickAdd = clientHooks.useQuickAddWalkIn();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | undefined>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter their name');
      return;
    }
    let added;
    try {
      added = await quickAdd.mutateAsync({ name: name.trim(), phone: phone.trim() });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${added.client.name} added`);
    // Back from the order wizard goes to New Order step 3 for the new job, not into this form
    navigate(`${bookingIn}/new/${added.client.id}/${added.job.id}/order?arrival=drop-off`, { replace: true });
  };

  return (
    <AppPage
      title="New Walk-in"
      icon={Footprints}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Name and phone, then the order</p>}
      back={`${bookingIn}/new-client`}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Name" required error={error}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. John Smith"
            autoFocus
            autoComplete="off"
            className="py-3 text-base"
            aria-invalid={Boolean(error)}
          />
        </Field>
        <Field label="Phone" hint="Optional. With the country code for WhatsApp, e.g. +44 7700 900123">
          <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" className="py-3 text-base" />
        </Field>
        <TouchButton type="submit" icon={Check} wide disabled={quickAdd.isPending}>
          {quickAdd.isPending ? 'Adding…' : 'Add walk-in'}
        </TouchButton>
      </form>
    </AppPage>
  );
}
