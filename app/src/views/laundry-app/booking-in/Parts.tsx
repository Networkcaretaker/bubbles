import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, CalendarDays, Check } from 'lucide-react';
import { TouchButton } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { itemHooks, serviceHooks } from '../../../hooks/catalogHooks';
import { SERVICE_CATEGORY_OPTIONS } from '../../../functions/catalog_functions';
import { labelHooks } from '../../../hooks/labelHooks';
import { intakeBagLabels, labelNames } from '../../../functions/package_functions';
import { LabelPrintPicker } from '../../../components/labels/LabelPrintPicker';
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

// Client and job at the top of a step: icon, client name (teal), job name, then any extra line and detail rows.
// compact = just the top part (no address or detail rows), e.g. on Inspection's count items page.
export function JobHeader({
  job,
  clientName,
  extra,
  compact = false,
  children,
}: {
  job?: ClientJob;
  clientName?: string;
  extra?: ReactNode;
  compact?: boolean;
  children?: ReactNode;
}) {
  const address = compact ? '' : formatAddress(job?.address);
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
      {!compact && (address || children) && (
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
  const { data: allServices = [] } = serviceHooks.useList();
  const itemById = useMemo(() => new Map(catalogItems.map((item) => [item.id, item])), [catalogItems]);
  const expected = order.expectedItems ?? [];
  // The services the client asked for (James, 2026-12-11)
  const servicesText = (order.serviceIds ?? []).map((id) => allServices.find((service) => service.id === id)?.name ?? 'Deleted service').join(', ');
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
      {servicesText && <DetailLine label="Services">{servicesText}</DetailLine>}
      {standingText && <DetailLine label="Standing">{standingText}</DetailLine>}
      {standing && job?.instructions?.trim() && <DetailLine label="Instructions">{job.instructions.trim()}</DetailLine>}
    </JobHeader>
  );
}

// The due date: quick buttons (big for touch) and a date picker for anything else. optional changes the hint only;
// label replaces the heading for another day (e.g. when it arrives); without a job there's no Usual button.
export function DueDateChooser({
  value,
  job,
  onChange,
  optional = false,
  label,
}: {
  value: string;
  job?: ClientJob;
  onChange: (day: string) => void;
  optional?: boolean;
  label?: string;
}) {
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
        <p className="text-sm text-accent-300">{label ?? (optional ? 'Due date (optional: leave it if it’s right)' : 'Due date')}</p>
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
export function JobFields({
  name,
  jobType,
  onName,
  onType,
  errors,
}: {
  name: string;
  jobType: JobType | null;
  onName: (name: string) => void;
  onType: (jobType: JobType) => void;
  errors: { jobName?: string; jobType?: string };
}) {
  return (
    <>
      <Field label="Client Job name" required error={errors.jobName} hint="e.g. Villa Sol, MY Aurora, Apartment 3B">
        <Input
          value={name}
          onChange={(e) => onName(e.target.value)}
          autoComplete="off"
          autoFocus
          className="py-3 text-base"
          aria-invalid={Boolean(errors.jobName)}
        />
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

// After an order is received (Booking In step 4, or New Order after Drop-off now; James 2026-12-04): the intake bag
// labels, one per bag, from the Intake bag label's default design (Setup → Labels), to print all or some.
// order is the order as saved (its WO number and bag count are on the labels).
export function BagLabels({ order, job, clientName, onDone }: { order: WorkOrder; job?: ClientJob; clientName?: string; onDone: () => void }) {
  const { data: designs = [] } = labelHooks.useList();
  const labels = useMemo(() => intakeBagLabels(order, workOrderName(job, clientName), labelNames(clientName, job), designs), [order, job, clientName, designs]);
  return (
    <>
      <div className="rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        <p className="flex items-center gap-2 text-lg font-bold text-white">
          <Check className="h-6 w-6 text-accent-300" /> {workOrderNumber(order)} received
        </p>
        <p className="text-sm text-accent-300">Print a label for each bag: {plural(order.bagsCount ?? 0, 'bag')}.</p>
      </div>
      {labels.length ? (
        <LabelPrintPicker labels={labels} pxPerMm={3} />
      ) : (
        <p className="text-accent-300">No intake bag label design is set up yet. Add one in Setup → Labels (Intake bag label).</p>
      )}
      <TouchButton icon={Check} wide onClick={onDone}>
        Done
      </TouchButton>
    </>
  );
}

// The services the client asked for (James, 2026-12-11), as the admin work order's Services: tap to choose any number,
// grouped by category; just a list on the work order for now. Optional: the button says Skip until one is chosen.
export function ServicesChooser({ selected, onChange, onNext, busy = false, nextLabel = 'Next' }: {
  selected: string[];
  onChange: (ids: string[]) => void;
  onNext: () => void;
  busy?: boolean;
  nextLabel?: string; // The button once something is chosen
}) {
  const { data: services = [], isLoading } = serviceHooks.useList();
  // Active services, plus any inactive one already chosen
  const shown = services.filter((service) => service.status !== 'inactive' || selected.includes(service.id)).sort((a, b) => a.name.localeCompare(b.name));
  const groups = SERVICE_CATEGORY_OPTIONS.map((option) => ({ ...option, services: shown.filter((service) => service.category === option.value) })).filter((group) => group.services.length);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((entry) => entry !== id) : [...selected, id]);

  return (
    <>
      <p className="text-lg font-medium text-white">Which services has the client asked for?</p>
      <p className="-mt-2 text-sm text-accent-300">Optional: tap any that apply, or skip.</p>
      {isLoading ? (
        <p className="text-accent-300">Loading services…</p>
      ) : !groups.length ? (
        <p className="text-accent-300">No services yet. Add them in the admin app (Setup → Services).</p>
      ) : (
        groups.map((group) => (
          <div key={group.value} className="space-y-2">
            <p className="text-xs font-medium text-accent-400">{group.label}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.services.map((service) => (
                <TouchButton
                  key={service.id}
                  icon={selected.includes(service.id) ? Check : undefined}
                  variant={selected.includes(service.id) ? 'primary' : 'secondary'}
                  onClick={() => toggle(service.id)}
                >
                  {service.name}
                </TouchButton>
              ))}
            </div>
          </div>
        ))
      )}
      <TouchButton icon={ArrowRight} wide disabled={busy} onClick={onNext}>
        {selected.length ? `${nextLabel} (${plural(selected.length, 'service')})` : 'Skip'}
      </TouchButton>
    </>
  );
}
