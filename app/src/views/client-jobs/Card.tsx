import { Building2, ClipboardCheck, ClipboardList, Info, ListChecks, MapPin, StickyNote } from 'lucide-react';
import type { ClientJob } from '../../types/client_job_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { JOB_STATUS_TONES, clientJobStatusLabel, jobTypeName, standingSummary } from '../../functions/client_functions';
import { formatAddress, formatIcon } from '../../functions/shared_functions';
import { latestNoteText } from '../../functions/note_functions';

interface CardProps {
  job: ClientJob;
  clientName?: string;
  activeOrders?: number; // How many active work orders; undefined while loading
  expanded: boolean;
  onToggle: () => void;
}

// Emoji for the job type, in the same round space as other cards' initials
export function JobIcon({ job }: { job: Pick<ClientJob, 'jobType'> }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-2xl">
      {formatIcon(job.jobType)}
    </div>
  );
}

// Every status has a badge (James, 2026-11-24: Active too)
export function JobStatusBadge({ job }: { job: Pick<ClientJob, 'status'> }) {
  return <Badge tone={JOB_STATUS_TONES[job.status]}>{clientJobStatusLabel(job.status)}</Badge>;
}

export default function Card({ job, clientName, activeOrders, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={job.name}
      subtitle={`${jobTypeName(job.jobType)} · ${clientName ?? 'No client'}`}
      avatar={<JobIcon job={job} />}
      badge={<JobStatusBadge job={job} />}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Building2}>{clientName ?? 'No client'}</DetailRow>
        <DetailRow icon={MapPin}>{formatAddress(job.address)}</DetailRow>
        {standingSummary(job) && <DetailRow icon={ClipboardCheck}>{standingSummary(job)}</DetailRow>}
        {job.instructions && <DetailRow icon={ListChecks}>{job.instructions}</DetailRow>}
        {latestNoteText(job.notes) && <DetailRow icon={StickyNote}>{latestNoteText(job.notes)}</DetailRow>}
      </CardSection>
      <CardActions>
        {/* The count is the active work orders, and the list opens filtered the same way */}
        <CardAction
          icon={ClipboardList}
          label={`${job.name}'s active work orders`}
          count={activeOrders}
          countWord="order"
          to={`/work-orders?job=${job.id}&status=active`}
        />
        <CardAction icon={Info} label={`Open ${job.name}`} primary to={`/client-jobs/${job.id}`} />
      </CardActions>
    </BaseCard>
  );
}
