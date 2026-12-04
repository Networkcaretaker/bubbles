import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { CalendarDays } from 'lucide-react';
import { TouchButton } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { itemHooks } from '../../../hooks/catalogHooks';
import { addDays, dueDateFor, logisticsLabel, toDayString, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { itemLineName } from '../../../functions/batch_functions';
import { formatAddress, formatDay, plural } from '../../../functions/shared_functions';
import { JobIcon } from '../../client-jobs/Card';
import { JOB_TYPE_OPTIONS, jobTypeEmoji, jobTypeName, standingSummary } from '../../../functions/client_functions';
import type { JobType } from '../../../types/client_interface';
import type { WorkOrder } from '../../../types/work_order_interface';
import type { ClientJob } from '../../../types/client_job_interface';

// Shared by the Booking In steps (Feature Phase 9): the job card at the top of each step, the due date chooser and
// the Client Job fields.

const detailsCard = 'rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4';

// Client and job at the top of a step: icon, client name (teal), job name, then any extra line and detail rows
export function JobHeader({ job, clientName, extra, children }: { job?: ClientJob; clientName?: string; extra?: ReactNode; children?: ReactNode }) {
  const address = formatAddress(job?.address);
  return (
    <div className={detailsCard}>
      <div className="flex items-center gap-4">
        <JobIcon job={{ jobType: job?.jobType ?? 'residential' }} />
        <div className="min-w-0 flex-1">
          {clientName && <p className="truncate text-sm font-medium text-accent-400">{clientName}</p>}
          <p className="truncate text-xl font-bold text-white">{workOrderName(job, clientName)}</p>
          {extra && <p className="truncate text-sm text-accent-300">{extra}</p>}
        </div>
      </div>
      {(address || children) && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {address && <DetailLine label="Address">{address}</DetailLine>}
          {children}
        </dl>
      )}
    </div>
  );
}

export function DetailLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-accent-300">{label}</dt>
      <dd className="text-accent-50">{children}</dd>
    </>
  );
}

// The work order being worked on: client, job, WO number, how it travels, due date, what arrived and any expected
// items. standing adds the job's standing instructions (inspection level, bags separate, the agreed text), for
// Inspection.
export function OrderDetails({ order, job, clientName, standing = false }: { order: WorkOrder; job?: ClientJob; clientName?: string; standing?: boolean }) {
  const { data: catalogItems = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(catalogItems.map((item) => [item.id, item])), [catalogItems]);
  const expected = order.expectedItems ?? [];
  const arrived = [order.bagsCount && plural(order.bagsCount, 'bag'), order.itemsCount && plural(order.itemsCount, 'item')].filter(Boolean).join(', ');
  const standingText = standing && job ? standingSummary(job) : '';
  return (
    <JobHeader job={job} clientName={clientName} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`}>
      <DetailLine label="Pickup / delivery">{logisticsLabel(order.logistics)}</DetailLine>
      <DetailLine label="Due">{formatDay(order.dueDate)}</DetailLine>
      {arrived && <DetailLine label="Arrived">{arrived}</DetailLine>}
      {expected.length > 0 && (
        <DetailLine label="Expected">{expected.map((line) => `${line.quantity} × ${itemLineName(line, itemById)}`).join(', ')}</DetailLine>
      )}
      {standingText && <DetailLine label="Standing">{standingText}</DetailLine>}
      {standing && job?.instructions?.trim() && <DetailLine label="Instructions">{job.instructions.trim()}</DetailLine>}
    </JobHeader>
  );
}

// The due date: quick buttons (big for touch) and a date picker for anything else. optional changes the hint only.
export function DueDateChooser({ value, job, onChange, optional = false }: { value: string; job?: ClientJob; onChange: (day: string) => void; optional?: boolean }) {
  const today = toDayString(new Date());
  const choices = [
    { label: 'Today', day: today },
    { label: 'Tomorrow', day: addDays(today, 1) },
    { label: 'In 2 days', day: addDays(today, 2) },
    { label: 'In 3 days', day: addDays(today, 3) },
    ...(job?.turnaroundDays ? [{ label: `Usual (${job.turnaroundDays} days)`, day: dueDateFor(job) }] : []),
  ].filter((choice, index, all) => all.findIndex((other) => other.day === choice.day) === index);

  return (
    <div className="space-y-3 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
      <div>
        <p className="text-sm text-accent-300">{optional ? 'Due date (optional: leave it if it’s right)' : 'Due date'}</p>
        <p className="flex items-center gap-2 text-2xl font-bold text-white">
          <CalendarDays className="h-6 w-6 text-accent-400" />
          {value ? formatDay(value) : 'Choose a day'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {choices.map((choice) => (
          <TouchButton key={choice.label} variant={choice.day === value ? 'primary' : 'secondary'} onClick={() => onChange(choice.day)}>
            {choice.label}
          </TouchButton>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-accent-300">Or pick a date</span>
        <Input type="date" value={value} min={today} onChange={(e) => e.target.value && onChange(e.target.value)} className="py-3 text-base" />
      </label>
    </div>
  );
}

// A Client Job's name and type (both needed), as in the New Client wizard and New Job
export function JobFields({ name, jobType, onName, onType, errors }: {
  name: string;
  jobType: JobType | null;
  onName: (name: string) => void;
  onType: (jobType: JobType) => void;
  errors: { jobName?: string; jobType?: string };
}) {
  return (
    <>
      <Field label="Client Job name" required error={errors.jobName} hint="e.g. Villa Sol, MY Aurora, Apartment 3B">
        <Input value={name} onChange={(e) => onName(e.target.value)} autoComplete="off" autoFocus className="py-3 text-base" aria-invalid={Boolean(errors.jobName)} />
      </Field>
      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Type *</p>
        <div className="grid grid-cols-2 gap-3">
          {JOB_TYPE_OPTIONS.map((option) => (
            <TouchButton key={option.value} variant={jobType === option.value ? 'primary' : 'secondary'} onClick={() => onType(option.value)}>
              <span className="text-xl">{jobTypeEmoji(option.value)}</span>
              {jobTypeName(option.value)}
            </TouchButton>
          ))}
        </div>
        {errors.jobType && <p className="text-sm text-danger-300">{errors.jobType}</p>}
      </div>
    </>
  );
}
