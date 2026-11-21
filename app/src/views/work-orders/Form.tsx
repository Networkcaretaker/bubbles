import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Client } from '../../types/client_interface';
import type { ClientJob } from '../../types/client_job_interface';
import type { Service } from '../../types/service_interface';
import type { Logistics, WorkOrderStatus } from '../../types/work_order_interface';
import { Choice, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { clientJobHooks } from '../../hooks/clientHooks';
import { formatIcon, plural, toWholeNumber } from '../../functions/shared_functions';
import { serviceCategoryLabel } from '../../functions/catalog_functions';
import {
  DEFAULT_TURNAROUND_DAYS,
  LOGISTICS_OPTIONS,
  WORK_ORDER_STATUS_OPTIONS,
  dueDateFor,
  fromDateTimeInput,
  logisticsFrom,
  previousOrderLabel,
  toDateTimeInput,
} from '../../functions/work_order_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { quoteHooks } from '../../hooks/quoteHooks';
import { expectedFromQuote, quoteNumber, startableQuotes } from '../../functions/quote_functions';
import { TimingWarnings } from './TimingWarnings';
import type { Arrival, Return } from '../../functions/work_order_functions';
import type { SectionFormProps } from '../../components/ui/Form';

// ---------- New work order ----------

// Either an existing client and one of its jobs, or a new walk-in (name + phone) who gets a "General" job
export type NewWorkOrderClient =
  | { kind: 'existing'; clientId: string; job: ClientJob }
  | { kind: 'walk-in'; name: string; phone: string };

export interface NewWorkOrderValues {
  client: NewWorkOrderClient;
  arrival: Arrival;
  logistics: Logistics;
  dueDate: string;
  bagsCount: number | null;
  copyFromId: string; // A previous order of the same job to copy batches from, or ''
  quoteId: string; // The quote it's started from (8g), or ''
}

interface NewWorkOrderFormProps {
  clients: Client[];
  initialClientId?: string; // Opened from a Client or Client Job page
  initialClientJobId?: string;
  initialQuoteId?: string; // Opened from a quote's "Start work order"
  onSubmit: (values: NewWorkOrderValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

const ARRIVAL_OPTIONS: { value: Arrival; label: string }[] = [
  { value: 'drop-off', label: 'Drop-off now' },
  { value: 'pickup', label: 'Arrange pickup' },
];

const RETURN_OPTIONS: { value: Return; label: string }[] = [
  { value: 'collect', label: 'Client collects' },
  { value: 'deliver', label: 'We deliver' },
];

const CLIENT_KIND_OPTIONS: { value: NewWorkOrderClient['kind']; label: string }[] = [
  { value: 'existing', label: 'Existing client' },
  { value: 'walk-in', label: 'New walk-in' },
];

export function NewWorkOrderForm({ clients, initialClientId = '', initialClientJobId = '', initialQuoteId = '', onSubmit, onCancel, submitting }: NewWorkOrderFormProps) {
  const [arrival, setArrival] = useState<Arrival>('drop-off');
  const [handBack, setHandBack] = useState<Return>('collect');
  const [clientKind, setClientKind] = useState<NewWorkOrderClient['kind']>('existing');
  const [clientId, setClientId] = useState(initialClientId);
  const [clientJobId, setClientJobId] = useState(initialClientJobId);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [dueDate, setDueDate] = useState(() => dueDateFor(undefined));
  const [bags, setBags] = useState('');
  // Where it starts from: '', 'quote:<id>' (8g) or 'order:<id>' (copy a previous order)
  const [startFrom, setStartFrom] = useState(initialQuoteId ? `quote:${initialQuoteId}` : '');
  const [errors, setErrors] = useState<{ client?: string; job?: string; name?: string; due?: string; bags?: string }>({});

  // The chosen client's active jobs
  const { data: allJobs = [], isLoading: jobsLoading } = clientJobHooks.useForClient(clientKind === 'existing' && clientId ? clientId : undefined);
  const jobs = allJobs.filter((job) => job.status !== 'inactive');
  const job = jobs.find((j) => j.id === clientJobId);

  // The job's previous orders (newest first), to copy batches from
  const { data: previousOrders = [] } = workOrderHooks.useForClientJob(clientKind === 'existing' && job ? job.id : undefined);
  // The quotes it can start from: accepted, not expired, for the client or this job, or one-off for its next order
  const { data: clientQuotes = [] } = quoteHooks.useForClient(clientKind === 'existing' && clientId ? clientId : undefined);
  const quotes = job ? startableQuotes(clientQuotes, clientId, job.id) : [];
  const quote = startFrom.startsWith('quote:') ? quotes.find((q) => q.id === startFrom.slice(6)) : undefined;
  const copyFromId = clientKind === 'existing' && startFrom.startsWith('order:') ? startFrom.slice(6) : '';
  const { data: copySourceBatches = [] } = batchHooks.useForWorkOrder(copyFromId || undefined);

  // Opened with a job already chosen: start the due date from its turnaround once it has loaded
  const [prefilledFor, setPrefilledFor] = useState('');
  if (job && prefilledFor !== job.id && job.id === initialClientJobId) {
    setPrefilledFor(job.id);
    setDueDate(dueDateFor(job));
  }

  // Choosing a job fills the due date from its usual turnaround; a client with one job gets it chosen
  const chooseJob = (id: string) => {
    setClientJobId(id);
    // A copy is of this job's orders; a chosen quote stays if it covers the new job (checked when shown)
    if (startFrom.startsWith('order:')) setStartFrom('');
    setPrefilledFor(id);
    setDueDate(dueDateFor(jobs.find((j) => j.id === id)));
  };

  const chooseClient = (id: string) => {
    setClientId(id);
    setClientJobId('');
    setStartFrom('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    const bagsCount = toWholeNumber(bags);
    if (clientKind === 'existing') {
      if (!clientId) found.client = 'Choose a client';
      else if (!job) found.job = 'Choose a client job';
    } else if (!walkInName.trim()) {
      found.name = 'Enter their name';
    }
    if (!dueDate) found.due = 'Choose the day it’s due';
    if (bags.trim() !== '' && bagsCount === null) found.bags = 'Enter a whole number';
    else if (arrival === 'drop-off' && !bagsCount) found.bags = 'How many bags arrived?';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    await onSubmit({
      client:
        clientKind === 'existing'
          ? { kind: 'existing', clientId, job: job as ClientJob }
          : { kind: 'walk-in', name: walkInName.trim(), phone: walkInPhone.trim() },
      arrival,
      logistics: logisticsFrom(arrival, handBack),
      dueDate,
      bagsCount,
      copyFromId,
      quoteId: clientKind === 'existing' && quote ? quote.id : '',
    });
  };

  // A client with a single active job: choose it straight away
  if (clientKind === 'existing' && clientId && !clientJobId && jobs.length === 1 && !jobsLoading) {
    chooseJob(jobs[0].id);
  }

  const jobHint = !clientId
    ? 'Choose a client first'
    : jobsLoading
      ? 'Loading…'
      : jobs.length === 0
        ? 'This client has no active jobs. Add one on the client’s page.'
        : undefined;

  // What starting from the chosen quote or order does
  const expectedCount = quote ? expectedFromQuote(quote).length : 0;
  const startHint = quote
    ? [
        quote.oneOff ? `${quoteNumber(quote)} becomes this work order's one-off quote` : `Priced by ${quoteNumber(quote)}, as all ${quote.clientJobId ? 'this job’s' : 'the client’s'} orders are`,
        expectedCount ? `its expected items (${expectedCount}) are copied` : 'it has no expected quantities',
      ].join('; ')
    : copyFromId
      ? "Copies that order's batches and counts; staff confirm or change them. Its counts become what we expect."
      : 'A quote (prices, expected items) or a previous order (batches and counts)';

  const turnaround = clientKind === 'existing' ? job?.turnaroundDays : undefined;
  const dueHint =
    clientKind === 'existing' && job
      ? `Usual turnaround for ${job.name}: ${plural(turnaround ?? DEFAULT_TURNAROUND_DAYS, 'day')}`
      : `Usual turnaround: ${plural(DEFAULT_TURNAROUND_DAYS, 'day')}`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Choice label="How does it arrive?" options={ARRIVAL_OPTIONS} value={arrival} onChange={setArrival} />

      <Choice
        label="Client"
        options={CLIENT_KIND_OPTIONS}
        value={clientKind}
        onChange={(kind) => {
          setClientKind(kind);
          setErrors({});
          if (kind === 'walk-in') setDueDate(dueDateFor(undefined));
          else if (job) setDueDate(dueDateFor(job));
        }}
      />

      {clientKind === 'existing' ? (
        <FieldRow>
          <Field label="Client" required error={errors.client}>
            <Select
              placeholder="Choose a client…"
              options={clients.filter((client) => client.status !== 'inactive' || client.id === clientId).map((client) => ({ value: client.id, label: client.name }))}
              value={clientId}
              onChange={(e) => chooseClient(e.target.value)}
              aria-invalid={Boolean(errors.client)}
            />
          </Field>
          <Field label="Client job" required error={errors.job} hint={errors.job ? undefined : jobHint}>
            <Select
              placeholder="Choose a job…"
              options={jobs.map((j) => ({ value: j.id, label: `${formatIcon(j.jobType)} ${j.name}` }))}
              value={clientJobId}
              onChange={(e) => chooseJob(e.target.value)}
              disabled={!clientId || jobs.length === 0}
              aria-invalid={Boolean(errors.job)}
            />
          </Field>
        </FieldRow>
      ) : (
        <>
          <FieldRow>
            <Field label="Name" required error={errors.name}>
              <Input value={walkInName} onChange={(e) => setWalkInName(e.target.value)} aria-invalid={Boolean(errors.name)} autoFocus />
            </Field>
            <Field label="Phone">
              <Input type="tel" value={walkInPhone} onChange={(e) => setWalkInPhone(e.target.value)} />
            </Field>
          </FieldRow>
          <p className="text-xs text-muted-300">
            Adds an Individual client who pays on collection, with a "General" Client Job. Full details can be added later.
          </p>
        </>
      )}

      <FieldRow>
        <Field label="Due" required error={errors.due} hint={dueHint}>
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-invalid={Boolean(errors.due)} />
        </Field>
        <Field
          label="Bags"
          required={arrival === 'drop-off'}
          error={errors.bags}
          hint={arrival === 'pickup' ? 'If known; can be added when it’s picked up' : 'How many arrived'}
        >
          <Input type="number" min={1} inputMode="numeric" value={bags} onChange={(e) => setBags(e.target.value)} aria-invalid={Boolean(errors.bags)} />
        </Field>
      </FieldRow>

      <Choice label="How does it go back?" options={RETURN_OPTIONS} value={handBack} onChange={setHandBack} />

      {clientKind === 'existing' && job && (previousOrders.length > 0 || quotes.length > 0) && (
        <Field label="Start from" hint={startHint}>
          <Select
            placeholder="Nothing: count from scratch"
            options={[
              ...quotes.map((q) => ({ value: `quote:${q.id}`, label: `From ${quoteNumber(q)} · ${q.name}` })),
              ...previousOrders.map((order) => ({ value: `order:${order.id}`, label: `Copy ${previousOrderLabel(order)}` })),
            ]}
            value={quote || copyFromId ? startFrom : ''}
            onChange={(e) => setStartFrom(e.target.value)}
          />
        </Field>
      )}
      {/* Copying an order that had hang-dry or outsourced items: warn now if the due day is too close */}
      {copyFromId && (
        <TimingWarnings
          order={{ dueDate, status: 'received' }}
          // The copies start at Sorting, whatever the old batches reached
          batches={copySourceBatches.map((b) => ({ ...b, status: 'sorting' as const }))}
          title="Last time's items might not be ready in time"
        />
      )}

      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Create work order" />
    </form>
  );
}

// ---------- Status ----------

export function StatusForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<WorkOrderStatus>) {
  const [status, setStatus] = useState(initial);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(status);
      }}
      noValidate
      className="space-y-3"
    >
      <Field label="Status" hint="Received, Ready and Collected / Delivered also record the date and time, if not set yet">
        <Select options={WORK_ORDER_STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as WorkOrderStatus)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Logistics ----------

export function LogisticsForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<Logistics>) {
  const [logistics, setLogistics] = useState(initial);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(logistics);
      }}
      noValidate
      className="space-y-3"
    >
      <Field label="Collection and delivery" hint={LOGISTICS_OPTIONS.find((option) => option.value === logistics)?.description}>
        <Select options={LOGISTICS_OPTIONS} value={logistics} onChange={(e) => setLogistics(e.target.value as Logistics)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Dates ----------

export interface DatesValues {
  dueDate: string;
  dateReceived: string | null;
  dateReady: string | null;
  dateHandedOver: string | null;
}

export function DatesForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<DatesValues>) {
  const [due, setDue] = useState(initial.dueDate);
  const [received, setReceived] = useState(toDateTimeInput(initial.dateReceived));
  const [ready, setReady] = useState(toDateTimeInput(initial.dateReady));
  const [handedOver, setHandedOver] = useState(toDateTimeInput(initial.dateHandedOver));
  const [dueError, setDueError] = useState<string>();

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (!due) {
          setDueError('Choose the day it’s due');
          return;
        }
        await onSubmit({
          dueDate: due,
          dateReceived: fromDateTimeInput(received),
          dateReady: fromDateTimeInput(ready),
          dateHandedOver: fromDateTimeInput(handedOver),
        });
      }}
      noValidate
      className="space-y-3"
    >
      <Field label="Due" required error={dueError}>
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-invalid={Boolean(dueError)} />
      </Field>
      <FieldRow>
        <Field label="Received">
          <Input type="datetime-local" value={received} onChange={(e) => setReceived(e.target.value)} />
        </Field>
        <Field label="Ready">
          <Input type="datetime-local" value={ready} onChange={(e) => setReady(e.target.value)} />
        </Field>
      </FieldRow>
      <Field label="Collected / delivered">
        <Input type="datetime-local" value={handedOver} onChange={(e) => setHandedOver(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Quantities ----------

export interface QuantitiesValues {
  bagsCount: number | null;
  itemsCount: number | null;
}

const toCount = (value: string) => (value === '' ? null : Math.max(0, Math.floor(Number(value))));

export function QuantitiesForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<QuantitiesValues>) {
  const [bags, setBags] = useState(initial.bagsCount?.toString() ?? '');
  const [items, setItems] = useState(initial.itemsCount?.toString() ?? '');

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit({ bagsCount: toCount(bags), itemsCount: toCount(items) });
      }}
      noValidate
      className="space-y-3"
    >
      <FieldRow>
        <Field label="Bags">
          <Input type="number" min={0} inputMode="numeric" value={bags} onChange={(e) => setBags(e.target.value)} />
        </Field>
        <Field label="Items">
          <Input type="number" min={0} inputMode="numeric" value={items} onChange={(e) => setItems(e.target.value)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Services: tick the services needed ----------

export function ServicesForm({ initial, services, onSubmit, onCancel, submitting }: SectionFormProps<string[]> & { services: Service[] }) {
  const [selected, setSelected] = useState<string[]>(initial);

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((s) => s !== id) : [...current, id]));

  // Active services, plus any inactive ones already chosen
  const shown = services.filter((service) => service.status !== 'inactive' || initial.includes(service.id));

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onSubmit(selected);
      }}
      noValidate
      className="space-y-3"
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {shown.map((service) => (
          <label
            key={service.id}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-accent-500/50 bg-brand-800/50 px-3 py-2 text-sm text-accent-50"
          >
            <input type="checkbox" checked={selected.includes(service.id)} onChange={() => toggle(service.id)} className="h-4 w-4 accent-accent-500" />
            <span className="min-w-0 flex-1 truncate">{service.name}</span>
            <span className="shrink-0 text-xs text-muted-300">{serviceCategoryLabel(service.category)}</span>
          </label>
        ))}
      </div>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
