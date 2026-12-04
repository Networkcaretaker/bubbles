import { useParams } from 'react-router-dom';
import { Copy, FilePlus, PackageOpen } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { JobHeader } from './Parts';

// Booking In → New Order, step 3 (Feature Phase 9, James 2026-12-04): a new work order, or a copy of an earlier one
// (Clone: placeholder for now).
export default function NewOrderChoice() {
  const { staffId, clientId, jobId } = useParams<{ staffId: string; clientId: string; jobId: string }>();
  const base = `/laundry-app/${staffId}/booking-in/new/${clientId}`;
  const { data: client } = clientHooks.useOne(clientId);
  const { data: job } = clientJobHooks.useOne(jobId);

  return (
    <AppPage title="New Order" icon={PackageOpen} subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 3 · New or clone</p>} back={base}>
      {job && <JobHeader job={job} clientName={client?.name} />}
      <TouchGrid>
        <TouchCard to={`${base}/${jobId}/order`} title="New work order" subtitle="Start a fresh order" icon={FilePlus} />
        <TouchCard title="Clone a work order" subtitle="Copy an earlier order" icon={Copy} soon />
      </TouchGrid>
    </AppPage>
  );
}
