import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2, UserPlus, X } from 'lucide-react';
import type { QuotePrice } from '../../types/quote_interface';
import type { ClientType, JobType } from '../../types/client_interface';
import { CLIENT_TYPE_OPTIONS, JOB_TYPE_OPTIONS } from '../../functions/client_functions';
import { toast } from '../../stores/toastStore';
import type { CatalogItem, ItemSize } from '../../types/item_interface';
import type { PricingUnit, Service } from '../../types/service_interface';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { PRICING_UNIT_OPTIONS, chargedInLoad, formatEuro, itemPrice, itemSizeLabel, toPrice, unitHasNoPrice } from '../../functions/catalog_functions';
import { quotePriceKey } from '../../functions/quote_functions';
import { workOrderNumber } from '../../functions/work_order_functions';
import { toWholeNumber } from '../../functions/shared_functions';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import type { QuoteValues } from '../../services/quote_service';

// ---------- Quick add (8h): a new enquiry's client and job, without leaving the quote ----------

const panelClass = 'space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3';

// A new client (Prospect) with its first Client Job (Pending): both become Active with their first work order
function NewProspectPanel({ onAdded }: { onAdded: (clientId: string, clientJobId: string) => void }) {
  const add = clientHooks.useQuickAddProspect();
  const [values, setValues] = useState({ name: '', clientType: '' as ClientType | '', phone: '', jobName: '', jobType: '' as JobType | '' });
  const [error, setError] = useState<string>();
  const set = (changes: Partial<typeof values>) => setValues((current) => ({ ...current, ...changes }));

  const submit = async () => {
    if (!values.name.trim()) return setError('Enter the client’s name');
    if (!values.clientType) return setError('Choose the client type');
    if (!values.jobName.trim()) return setError('Enter a name for the Client Job, e.g. Villa Sol');
    if (!values.jobType) return setError('Choose the job type');
    setError(undefined);
    let added;
    try {
      added = await add.mutateAsync({ name: values.name, phone: values.phone, clientType: values.clientType, jobName: values.jobName, jobType: values.jobType });
    } catch {
      return;
    }
    toast.success(`${added.client.name} added as a Prospect`);
    onAdded(added.client.id, added.job.id);
  };

  return (
    <div className={panelClass}>
      <p className="font-bold text-white">New client</p>
      <FieldRow>
        <Field label="Name" required>
          <Input value={values.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
        </Field>
        <Field label="Type" required>
          <Select placeholder="Choose…" options={CLIENT_TYPE_OPTIONS} value={values.clientType} onChange={(e) => set({ clientType: e.target.value as ClientType })} />
        </Field>
      </FieldRow>
      <Field label="Phone" hint="Optional, e.g. the WhatsApp number">
        <Input type="tel" value={values.phone} onChange={(e) => set({ phone: e.target.value })} />
      </Field>
      <FieldRow>
        <Field label="Client Job" required>
          <Input value={values.jobName} onChange={(e) => set({ jobName: e.target.value })} placeholder="e.g. Villa Sol" />
        </Field>
        <Field label="Job type" required>
          <Select placeholder="Choose…" options={JOB_TYPE_OPTIONS} value={values.jobType} onChange={(e) => set({ jobType: e.target.value as JobType })} />
        </Field>
      </FieldRow>
      <p className="text-xs text-muted-300">The client starts as a Prospect and the job as Pending. Both become Active with their first work order. Other details can be added later.</p>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button icon={UserPlus} onClick={submit} loading={add.isPending}>
        Add client
      </Button>
    </div>
  );
}

// A new Client Job (Pending) for the chosen client
function NewJobPanel({ clientId, onAdded }: { clientId: string; onAdded: (clientJobId: string) => void }) {
  const create = clientJobHooks.useCreate();
  const [name, setName] = useState('');
  const [jobType, setJobType] = useState<JobType | ''>('');
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!name.trim()) return setError('Enter a name for the Client Job, e.g. Villa Sol');
    if (!jobType) return setError('Choose the job type');
    setError(undefined);
    let job;
    try {
      job = await create.mutateAsync({ name: name.trim(), jobType, status: 'pending', clientId, address: {}, notes: [] });
    } catch {
      return;
    }
    toast.success(`${job.name} added as Pending`);
    onAdded(job.id);
  };

  return (
    <div className={panelClass}>
      <p className="font-bold text-white">New Client Job</p>
      <FieldRow>
        <Field label="Name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Villa Sol" autoFocus />
        </Field>
        <Field label="Job type" required>
          <Select placeholder="Choose…" options={JOB_TYPE_OPTIONS} value={jobType} onChange={(e) => setJobType(e.target.value as JobType)} />
        </Field>
      </FieldRow>
      <p className="text-xs text-muted-300">It starts as Pending and becomes Active with its first work order.</p>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button icon={Plus} onClick={submit} loading={create.isPending}>
        Add Client Job
      </Button>
    </div>
  );
}

// ---------- Details: who it's for, expiry, discount, fixed price, notes ----------

export type QuoteDetailsValues = Omit<QuoteValues, 'prices'>;

const NEXT = 'next';

interface DetailsFormProps {
  initial: QuoteDetailsValues;
  onSubmit: (values: QuoteDetailsValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  submitLabel?: string;
  lockClient?: boolean; // Editing: the client can't change (its prices and links were made for it)
}

export function QuoteDetailsForm({ initial, onSubmit, onCancel, submitting, submitLabel = 'Save', lockClient }: DetailsFormProps) {
  const [name, setName] = useState(initial.name);
  const [clientId, setClientId] = useState(initial.clientId);
  const [clientJobId, setClientJobId] = useState(initial.clientJobId ?? '');
  // '' = all its work orders, 'next' = one-off for the next work order started from it, else that work order
  const [workOrderId, setWorkOrderId] = useState(initial.workOrderId ?? (initial.oneOff ? NEXT : ''));
  const [validUntil, setValidUntil] = useState(initial.validUntil ?? '');
  const [discount, setDiscount] = useState(initial.discountPercent === null ? '' : String(initial.discountPercent));
  const [fixedPrice, setFixedPrice] = useState(initial.fixedPrice === null ? '' : String(initial.fixedPrice));
  const [notes, setNotes] = useState(initial.notes);
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState<'client' | 'job' | null>(null); // The quick "new client" / "new job" panel open

  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useForClient(clientId || undefined);
  const { data: orders = [] } = workOrderHooks.useForClientJob(clientJobId || undefined);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the quote a name, e.g. Villa Sol rates 2027');
    if (!clientId) return setError('Choose the client');
    const discountValue = discount.trim() ? toPrice(discount) : null;
    if (discount.trim() && (discountValue === null || discountValue <= 0 || discountValue >= 100)) return setError('The discount must be between 0 and 100%');
    const fixed = workOrderId && clientJobId && fixedPrice.trim() ? toPrice(fixedPrice) : null;
    if (workOrderId && fixedPrice.trim() && fixed === null) return setError('The fixed price must be a number, 0 or more');
    setError(undefined);
    await onSubmit({
      name: name.trim(),
      clientId,
      clientJobId: clientJobId || null,
      workOrderId: clientJobId && workOrderId && workOrderId !== NEXT ? workOrderId : null,
      oneOff: Boolean(clientJobId && workOrderId),
      validUntil: validUntil || null,
      discountPercent: discountValue,
      fixedPrice: fixed,
      notes,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={error}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Villa Sol rates 2027" aria-invalid={Boolean(error)} />
      </Field>
      <Field label="Client" required hint={lockClient ? "A quote stays with its client. Make a new quote for another client." : undefined}>
        <div className="flex items-center gap-2">
          <Select
            placeholder="Choose a client…"
            options={clients
              .filter((client) => client.status !== 'inactive' || client.id === clientId)
              .map((client) => ({ value: client.id, label: client.status === 'prospect' ? `${client.name} (prospect)` : client.name }))}
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setClientJobId('');
              setWorkOrderId('');
            }}
            disabled={lockClient}
          />
          {!lockClient && <IconButton icon={adding === 'client' ? X : UserPlus} label={adding === 'client' ? 'Cancel new client' : 'New client'} active={adding === 'client'} onClick={() => setAdding(adding === 'client' ? null : 'client')} />}
        </div>
      </Field>
      {adding === 'client' && (
        <NewProspectPanel
          onAdded={(client, job) => {
            setClientId(client);
            setClientJobId(job);
            setWorkOrderId('');
            setAdding(null);
          }}
        />
      )}
      <FieldRow>
        <Field label="Client Job" hint="Leave on All jobs for the client's standard prices">
          <div className="flex items-center gap-2">
            <Select
              placeholder="All jobs"
              options={jobs
                .filter((job) => job.status !== 'inactive' || job.id === clientJobId)
                .map((job) => ({ value: job.id, label: job.status === 'pending' ? `${job.name} (pending)` : job.name }))}
              value={clientJobId}
              onChange={(e) => {
                setClientJobId(e.target.value);
                setWorkOrderId('');
              }}
              disabled={!clientId}
            />
            {clientId && (
              <IconButton icon={adding === 'job' ? X : Plus} label={adding === 'job' ? 'Cancel new Client Job' : 'New Client Job'} active={adding === 'job'} onClick={() => setAdding(adding === 'job' ? null : 'job')} />
            )}
          </div>
        </Field>
        <Field label="Work order" hint={workOrderId === NEXT ? 'Linked to the work order started from this quote' : 'Only for a one-off quote'}>
          <Select
            placeholder="All work orders"
            options={[{ value: NEXT, label: 'Next work order (one-off)' }, ...orders.map((order) => ({ value: order.id, label: `${workOrderNumber(order)} · due ${order.dueDate}` }))]}
            value={workOrderId}
            onChange={(e) => setWorkOrderId(e.target.value)}
            disabled={!clientJobId}
          />
        </Field>
      </FieldRow>
      {adding === 'job' && clientId && (
        <NewJobPanel
          clientId={clientId}
          onAdded={(job) => {
            setClientJobId(job);
            setWorkOrderId('');
            setAdding(null);
          }}
        />
      )}
      <FieldRow>
        <Field label="Valid until" hint="Last day it applies; leave empty for no expiry">
          <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </Field>
        <Field label="Discount (%)" hint="Off the catalogue for anything not priced below">
          <Input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="e.g. 10" />
        </Field>
      </FieldRow>
      {workOrderId && clientJobId && (
        <Field label="Fixed price for the whole order (€, without IVA)" hint="Optional. Replaces the calculated charges with one line: As quoted">
          <Input inputMode="decimal" value={fixedPrice} onChange={(e) => setFixedPrice(e.target.value)} />
        </Field>
      )}
      <Field label="Notes" hint="Terms or anything else agreed">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Specific prices ----------

interface PriceRow {
  serviceId: string;
  itemId: string; // '' = any item
  size: string; // '' = any size
  unit: PricingUnit;
  price: string;
  expected: string; // Expected quantity (item prices only), '' = not given
}

// The catalogue price for a row, to compare with (null = none)
function cataloguePrice(row: PriceRow, items: Map<string, CatalogItem>, services: Map<string, Service>): number | null {
  const service = services.get(row.serviceId);
  if (!row.itemId) return service?.prices.find((entry) => entry.unit === row.unit)?.price ?? null;
  const entry = items.get(row.itemId)?.prices?.find((price) => price.serviceId === row.serviceId && price.unit === row.unit);
  if (!entry) return service?.prices.find((price) => price.unit === row.unit)?.price ?? null;
  return itemPrice(entry, service, (row.size || undefined) as ItemSize | undefined).price;
}

interface PricesFormProps {
  initial: QuotePrice[];
  items: CatalogItem[];
  services: Service[];
  onSubmit: (prices: QuotePrice[]) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Specific prices: an item + service (any size, or one size), or a service alone (e.g. per load). The catalogue price
// is shown next to each for comparison.
export function QuotePricesForm({ initial, items, services, onSubmit, onCancel, submitting }: PricesFormProps) {
  const [rows, setRows] = useState<PriceRow[]>(
    initial.map((price) => ({ serviceId: price.serviceId, itemId: price.itemId ?? '', size: price.size ?? '', unit: price.unit, price: String(price.price), expected: price.expectedQuantity ? String(price.expectedQuantity) : '' })),
  );
  const [error, setError] = useState<string>();
  const itemById = new Map(items.map((item) => [item.id, item]));
  const serviceById = new Map(services.map((service) => [service.id, service]));

  const update = (index: number, changes: Partial<PriceRow>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  // The units a row can use: the item's units for the service, else the service's; never free / on quote
  const unitsFor = (row: PriceRow): PricingUnit[] => {
    const fromItem = row.itemId ? (itemById.get(row.itemId)?.prices ?? []).filter((p) => p.serviceId === row.serviceId).map((p) => p.unit) : [];
    const fromService = serviceById.get(row.serviceId)?.prices.map((p) => p.unit) ?? [];
    const units = (fromItem.length ? fromItem : fromService).filter((unit) => !unitHasNoPrice(unit));
    return units.length ? [...new Set(units)] : ['per_item'];
  };

  // Services: active ones; for a chosen item, the ones it lists first
  const serviceOptions = services.filter((service) => service.status !== 'inactive').map((service) => ({ value: service.id, label: service.name }));
  const itemOptions = (row: PriceRow) =>
    items
      .filter((item) => item.status !== 'inactive' || item.id === row.itemId)
      .filter((item) => !row.serviceId || (item.prices ?? []).some((price) => price.serviceId === row.serviceId) || item.id === row.itemId)
      .map((item) => ({ value: item.id, label: item.name }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const prices: QuotePrice[] = [];
    for (const row of rows) {
      if (!row.serviceId) return setError('Choose a service for every row, or remove it');
      const price = toPrice(row.price);
      if (price === null) return setError('Enter every price (0 or more)');
      const expected = row.itemId && row.expected.trim() ? toWholeNumber(row.expected) : null;
      if (row.itemId && row.expected.trim() && !expected) return setError('An expected quantity must be a whole number above 0');
      prices.push({ serviceId: row.serviceId, itemId: row.itemId || null, size: row.itemId && row.size ? (row.size as ItemSize) : null, unit: row.unit, price, expectedQuantity: expected });
    }
    if (new Set(prices.map(quotePriceKey)).size !== prices.length) return setError('The same service, item, size and unit is priced twice');
    setError(undefined);
    await onSubmit(prices);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No specific prices: the discount (if any) applies to everything.</p>}
      {rows.map((row, index) => {
        const sizes = row.itemId ? (itemById.get(row.itemId)?.sizes ?? []) : [];
        const catalogue = row.serviceId ? cataloguePrice(row, itemById, serviceById) : null;
        const unitOptions = PRICING_UNIT_OPTIONS.filter((option) => unitsFor(row).includes(option.value));
        return (
          <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
            <div className="flex items-end gap-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <Field label="Service">
                  <Select
                    placeholder="Choose…"
                    options={serviceOptions}
                    value={row.serviceId}
                    onChange={(e) => {
                      const next = { ...row, serviceId: e.target.value };
                      update(index, { serviceId: e.target.value, unit: unitsFor(next)[0] });
                    }}
                  />
                </Field>
                <Field label="Item">
                  <Select
                    placeholder="Any item"
                    options={itemOptions(row)}
                    value={row.itemId}
                    onChange={(e) => {
                      const next = { ...row, itemId: e.target.value, size: '' };
                      update(index, { itemId: e.target.value, size: '', unit: unitsFor(next).includes(row.unit) ? row.unit : unitsFor(next)[0] });
                    }}
                    disabled={!row.serviceId}
                  />
                </Field>
              </div>
              <IconButton icon={Trash2} label="Remove price" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Field label="Size">
                <Select placeholder="Any size" options={sizes.map((size) => ({ value: size, label: itemSizeLabel(size) }))} value={row.size} onChange={(e) => update(index, { size: e.target.value })} disabled={sizes.length === 0} />
              </Field>
              <Field label="Charged">
                <Select
                  options={unitOptions.map((option) => ({ value: option.value, label: chargedInLoad(option.value) ? `In the load (${option.label.toLowerCase()})` : option.label }))}
                  value={row.unit}
                  onChange={(e) => update(index, { unit: e.target.value as PricingUnit })}
                  disabled={!row.serviceId}
                />
              </Field>
              <Field label="Price (€)" hint={catalogue !== null ? `Catalogue ${formatEuro(catalogue)}` : row.serviceId ? 'No catalogue price' : undefined}>
                <Input inputMode="decimal" value={row.price} onChange={(e) => update(index, { price: e.target.value })} />
              </Field>
              <Field label="Expected" hint={row.itemId ? 'Optional: how many' : 'Choose an item'}>
                <Input type="number" min={1} inputMode="numeric" value={row.itemId ? row.expected : ''} onChange={(e) => update(index, { expected: e.target.value })} disabled={!row.itemId} />
              </Field>
            </div>
          </div>
        );
      })}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, { serviceId: '', itemId: '', size: '', unit: 'per_item', price: '', expected: '' }])}>
        Add price
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
