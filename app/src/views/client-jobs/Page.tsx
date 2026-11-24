
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Building2, Map as MapIcon, MapPin, Trash2 } from 'lucide-react';
import { deliveryZoneHooks } from '../../hooks/deliveryHooks';
import { formatZonePrice } from '../../functions/delivery_functions';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import type { ClientJob } from '../../types/client_job_interface';
import { JOB_STATUS_TONES, clientJobStatusLabel, jobTypeName } from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { JobIcon } from './Card';
import { NotesSection } from '../../components/notes/NotesSection';
import { JobDetailsForm, JobLocationForm } from './Form';
import { StandingInstructionsForm, StandingInstructionsView, WashOverridesForm, WashOverridesView } from './StandingInstructions';
import { washProgramHooks } from '../../hooks/washingHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import LinkedWorkOrdersSection from '../work-orders/LinkedWorkOrdersSection';

type EditingSection = 'details' | 'instructions' | 'overrides' | 'location';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const jobQuery = clientJobHooks.useOne(id);
  const job = jobQuery.data;
  const { data: client } = clientHooks.useOne(job?.clientId ?? undefined);
  const updateJob = clientJobHooks.useUpdate();
  const removeJob = clientJobHooks.useRemove();
  const { data: programs = [] } = washProgramHooks.useList();
  const { data: zones = [] } = deliveryZoneHooks.useList();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to client jobs" onClick={() => navigate('/client-jobs')} />;

  if (jobQuery.isLoading) {
    return (
      <BasePage title="Client Job" icon={Briefcase} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (jobQuery.error || !job) {
    return (
      <BasePage title="Client Job" icon={Briefcase} actions={backButton}>
        <ErrorState message={jobQuery.error?.message ?? 'Client job not found.'} onRetry={() => jobQuery.refetch()} />
      </BasePage>
    );
  }

  const zone = job.deliveryZoneId ? zones.find((entry) => entry.id === job.deliveryZoneId) : undefined;

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<ClientJob, 'id' | 'timestamp' | 'createdBy' | 'clientId'>>, message: string) => {
    try {
      await updateJob.mutateAsync({ id: job.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${job.name}?`,
      message: 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeJob.mutateAsync(job.id);
    } catch {
      return;
    }
    toast.success(`${job.name} deleted`);
    navigate('/client-jobs');
  };


  return (
    <BasePage
      title={job.name}
      icon={Briefcase}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete client job" onClick={handleDelete} disabled={removeJob.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <JobIcon job={job} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{job.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{client?.name ?? 'No client'}</p>
          </div>
          <Badge tone={JOB_STATUS_TONES[job.status]}>{clientJobStatusLabel(job.status)}</Badge>
        </div>
      </Panel>

      {/* Client (fixed once the job is created, so no edit button) */}
      <Section title="Client">
        {client ? (
          <Link to={`/clients/${client.id}`} className="flex items-center gap-2 font-bold hover:text-accent-300">
            <Building2 className="h-3 w-3 shrink-0" />
            {client.name}
          </Link>
        ) : (
          <p className="text-muted-300">Not linked to a client.</p>
        )}
      </Section>

      {/* Work orders for this job, active ones first shown */}
      <LinkedWorkOrdersSection kind="client-job" job={job} clientName={client?.name} />

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <JobDetailsForm
            initial={{ name: job.name, jobType: job.jobType, status: job.status }}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateJob.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Type:</span> {jobTypeName(job.jobType)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {clientJobStatusLabel(job.status)}{job.status === 'pending' && ' (becomes Active with its first work order)'}
              {job.status === 'silent' && ' (no active work order right now)'}
            </p>
          </>
        )}
      </Section>

      {/* Standing instructions: what everyone works to for this job */}
      <Section title="Standing instructions" actions={editButton('instructions', 'Edit standing instructions')}>
        {editing === 'instructions' ? (
          <StandingInstructionsForm
            initial={{
              turnaroundDays: job.turnaroundDays ?? null,
              inspectionLevel: job.inspectionLevel ?? 'standard',
              keepBagsSeparate: job.keepBagsSeparate ?? false,
              packingStyle: job.packingStyle ?? '',
              instructions: job.instructions ?? '',
            }}
            onSubmit={(values) => save(values, 'Standing instructions saved')}
            onCancel={() => setEditing(null)}
            submitting={updateJob.isPending}
          />
        ) : (
          <StandingInstructionsView job={job} />
        )}
      </Section>

      {/* This job's own wash recipes for some item categories */}
      <Section title="Wash recipe overrides" actions={editButton('overrides', 'Edit wash recipe overrides')}>
        {editing === 'overrides' ? (
          <WashOverridesForm
            initial={job.washProgramOverrides ?? []}
            programs={programs}
            onSubmit={(washProgramOverrides) => save({ washProgramOverrides }, 'Wash recipe overrides saved')}
            onCancel={() => setEditing(null)}
            submitting={updateJob.isPending}
          />
        ) : (
          <WashOverridesView job={job} programs={programs} />
        )}
      </Section>

      {/* Location */}
      <Section title="Location" actions={editButton('location', 'Edit location')}>
        {editing === 'location' ? (
          <JobLocationForm
            initial={{ address: job.address ?? {}, deliveryZoneId: job.deliveryZoneId ?? null }}
            zones={zones}
            onSubmit={(values) => save(values, 'Location saved')}
            onCancel={() => setEditing(null)}
            submitting={updateJob.isPending}
          />
        ) : (
          <>
            <DetailRow icon={MapPin}>{formatAddress(job.address)}</DetailRow>
            <DetailRow icon={MapIcon}>
              {zone ? (
                <Link to={`/delivery-zones/${zone.id}`} className="hover:text-accent-300">
                  <span className="font-bold">{zone.name}</span> <span className="text-muted-300">· {formatZonePrice(zone)}</span>
                </Link>
              ) : (
                <span className="text-muted-300">No usual delivery zone</span>
              )}
            </DetailRow>
          </>
        )}
      </Section>

      {/* Notes */}
      <NotesSection collection="client-jobs" record={job} />

      <RecordSection timestamp={job.timestamp} createdBy={job.createdBy} updatedBy={job.updatedBy} />
    </BasePage>
  );
}
