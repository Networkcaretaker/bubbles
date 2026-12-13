import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, Check } from 'lucide-react';
import { AppPage, TouchButton } from '../../components/apps/Touch';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import type { JobType } from '../../types/client_interface';
import { JobFields } from '../laundry-app/booking-in/Parts';

// /client-app/{clientId}/jobs/new (James, 2026-12-13): the client adds a job, as the laundry app's New Job does. Only
// its name and type; no order. Saved as Pending (with the usual new-job defaults), then its page opens. A Pending job
// can be deleted by the client.
export default function ClientNewJob() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const jobs = `/client-app/${clientId}/jobs`;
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
    // Back from the new job goes to the jobs list, not into this form
    navigate(`${jobs}/${created.id}`, { replace: true });
  };

  return (
    <AppPage
      title="New Job"
      icon={Briefcase}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{client ? `A new job for ${client.name}` : 'A new job'}</p>}
      back={jobs}
    >
      <div className="space-y-1">
        <p className="text-2xl font-bold text-white">Your new job</p>
        <p className="text-sm text-accent-300">The villa, yacht or property your laundry comes from.</p>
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
