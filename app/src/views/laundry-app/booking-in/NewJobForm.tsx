import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, Check } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { toast } from '../../../stores/toastStore';
import type { JobType } from '../../../types/client_interface';
import { JobFields } from './Parts';

// Booking In → New Order → (existing client) → New Job (Feature Phase 9, James 2026-12-04): the Client Job step of
// the New Client wizard for a client we already have. Name and type are needed. Saved as Pending (until its first
// work order) with the usual new-job defaults, then on to New Order step 3 for it (New work order / Clone).
// from = clients (James, 2026-12-06: Laundry app → Clients → a client → Add a job, e.g. for a Prospect): Back goes to
// the client's jobs, and once saved the new job's work orders open (with New work order) instead of New Order step 3.
export default function NewJobForm({ from = 'booking-in' }: { from?: 'booking-in' | 'clients' }) {
  const { staffId, clientId } = useParams<{ staffId: string; clientId: string }>();
  const navigate = useNavigate();
  const clientJobs = from === 'clients' ? `/laundry-app/${staffId}/clients/${clientId}` : `/laundry-app/${staffId}/booking-in/new/${clientId}`;
  const { data: client } = clientHooks.useOne(clientId);
  const createJob = clientJobHooks.useCreate();

  const [name, setName] = useState('');
  const [jobType, setJobType] = useState<JobType | null>(null);
  const [errors, setErrors] = useState<{ jobName?: string; jobType?: string }>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.jobName = 'Enter the job’s name';
    if (!jobType) found.jobType = 'Choose the job’s type';
    setErrors(found);
    if (Object.keys(found).length || !jobType || !clientId) return;
    let created;
    try {
      created = await createJob.mutateAsync({ name: name.trim(), jobType, status: 'pending', clientId, address: {}, notes: [] });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${created.name} added`);
    // Back from step 3 goes to the client's jobs (now with this one), not into this form
    navigate(from === 'clients' ? `${clientJobs}/jobs/${created.id}` : `${clientJobs}/${created.id}`, { replace: true });
  };

  return (
    <AppPage
      title="New Job"
      icon={Briefcase}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{client ? `A new Client Job for ${client.name}` : 'A new Client Job'}</p>}
      back={clientJobs}
    >
      <div className="space-y-1">
        <p className="text-2xl font-bold text-white">Their Client Job</p>
        <p className="text-sm text-accent-300">The villa, yacht or property this laundry comes from.</p>
      </div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <JobFields name={name} jobType={jobType} onName={setName} onType={setJobType} errors={errors} />
        <TouchButton type="submit" icon={Check} wide disabled={createJob.isPending}>
          {createJob.isPending ? 'Saving…' : 'Save job'}
        </TouchButton>
      </form>
    </AppPage>
  );
}
