import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { CostBlock } from './CostBlock';
import { Link } from 'react-router-dom';
import { Check, EyeOff, PackageCheck, Pencil, Printer, Send, Trash2, Truck, X } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import type { ClientJob } from '../../types/client_job_interface';
import { LabelPrintPicker } from '../../components/labels/LabelPrintPicker';
import { labelNames, vendorLabels } from '../../functions/package_functions';
import { labelHooks } from '../../hooks/labelHooks';
import type { Outsourcing } from '../../types/outsourcing_interface';
import type { Vendor, VendorComingBack, VendorGoingOut } from '../../types/vendor_interface';
import type { Service } from '../../types/service_interface';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { CheckChip, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { ErrorState, Spinner } from '../../components/ui/States';
import { NotesSection } from '../../components/notes/NotesSection';
import { plural, toggleIn, toWholeNumber } from '../../functions/shared_functions';
import { itemCount, isSubBatch } from '../../functions/batch_functions';
import { COMING_BACK_OPTIONS, GOING_OUT_OPTIONS, comingBackLabel, goingOutLabel } from '../../functions/vendor_functions';
import {
  OUTSOURCING_STATUS_TONES,
  countMismatch,
  expectedBackFor,
  isOpenOutsourcing,
  isOverdueBack,
  outsourcedServiceIds,
  outsourcingStatusLabel,
  suggestedVendorId,
  turnaroundFor,
  vendorServiceIds,
} from '../../functions/outsourcing_functions';
import { formatDueDate, toDayString } from '../../functions/work_order_functions';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import { serviceHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// Sending a batch (or sub-batch) to a vendor, and following it there and back: to send → sent → returned → checked.
// Shown when the batch has outsourced services, was split off for outsourcing, or has been out before.
export default function OutsourcingSection({ batch, order, clientJob, clientName }: { batch: Batch; order?: WorkOrder; clientJob?: ClientJob; clientName?: string }) {
  const records = outsourcingHooks.useForBatch(batch.id);
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const { data: designs = [] } = labelHooks.useList();
  const createRecord = outsourcingHooks.useCreate();
  const updateRecord = outsourcingHooks.useUpdate();
  const removeRecord = outsourcingHooks.useRemove();
  const [form, setForm] = useState<'new' | string | null>(null);
  const [showLabel, setShowLabel] = useState(false);
  // Vendor labels to print, one for each bag or package going out: 1/3, 2/3… on a design with the count (as the
  // Laundry app's Send to vendor, James 2026-12-11)
  const [labelCount, setLabelCount] = useState('1');

  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const vendorById = useMemo(() => new Map(vendors.map((vendor) => [vendor.id, vendor])), [vendors]);
  const outsourced = outsourcedServiceIds(batch, serviceById);
  const list = records.data ?? [];
  const open = list.find(isOpenOutsourcing);
  const wanted = outsourced.length > 0 || batch.reason === 'outsourcing';

  // Nothing to show: no outsourced services, not split off for it, never out
  if (!wanted && list.length === 0 && !records.isLoading) return null;

  const editing = form && form !== 'new' ? list.find((record) => record.id === form) : undefined;

  const save = async (values: RecordValues) => {
    try {
      if (editing) await updateRecord.mutateAsync({ id: editing.id, changes: values });
      else await createRecord.mutateAsync({ ...values, batchId: batch.id });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(editing ? 'Saved' : `Ready to send to ${vendorById.get(values.vendorId)?.name ?? 'the vendor'}`);
    setForm(null);
  };

  const remove = async (record: Outsourcing) => {
    const confirmed = await confirmDialog({ title: 'Cancel sending this batch out?', message: 'The record is deleted. Nothing has gone yet.', confirmLabel: 'Cancel it', danger: true });
    if (!confirmed) return;
    try {
      await removeRecord.mutateAsync(record.id);
    } catch {
      return;
    }
    toast.success('Cancelled');
  };

  return (
    <Section title="Outsourcing">
      {outsourced.length > 0 && (
        <p className="text-xs text-accent-100">
          Outsourced services: {outsourced.map((id) => serviceById.get(id)?.name).filter(Boolean).join(', ')}
        </p>
      )}

      {!open && !form && (
        <Button variant={wanted ? 'primary' : 'secondary'} icon={Send} onClick={() => setForm('new')} disabled={(batch.itemLines ?? []).length === 0}>
          Send to vendor
        </Button>
      )}

      {form && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <RecordForm
            key={form}
            initial={editing}
            batch={batch}
            vendors={vendors}
            services={services}
            outsourced={outsourced}
            onSubmit={save}
            onCancel={() => setForm(null)}
            submitting={createRecord.isPending || updateRecord.isPending}
          />
        </div>
      )}

      {records.isLoading && <Spinner className="h-5 w-5" />}
      {records.error && <ErrorState message={records.error.message} onRetry={() => records.refetch()} />}

      {list.map((record) => (
        <RecordCard
          key={record.id}
          record={record}
          vendorName={vendorById.get(record.vendorId)?.name ?? 'Deleted vendor'}
          serviceNames={record.serviceIds.map((id) => serviceById.get(id)?.name ?? 'Deleted service')}
          onEdit={() => setForm(record.id)}
          onRemove={() => remove(record)}
          cost={<CostBlock record={record} batch={batch} vendor={vendorById.get(record.vendorId)} services={serviceById} />}
        />
      ))}

      {isSubBatch(batch) && open?.status === 'sent' && <p className="text-xs text-muted-300">The main batch waits for this sub-batch while it's at the vendor.</p>}

      {/* The vendor label for what's going out, to print */}
      {open && (
        <>
          <Button variant="secondary" icon={showLabel ? EyeOff : Printer} onClick={() => setShowLabel(!showLabel)}>
            {showLabel ? 'Hide vendor label' : 'Vendor label'}
          </Button>
          {showLabel && (
            <>
              <Field label="How many labels?" hint="One for each bag or package going out">
                <Input type="number" min={1} max={50} inputMode="numeric" value={labelCount} onChange={(e) => setLabelCount(e.target.value)} className="w-24" />
              </Field>
              <LabelPrintPicker
                labels={vendorLabels(
                  [open],
                  new Map([[batch.id, batch]]),
                  new Map(vendors.map((v) => [v.id, v.name])),
                  order,
                  labelNames(clientName, clientJob),
                  designs,
                  Math.min(50, Math.max(1, toWholeNumber(labelCount) ?? 1)),
                )}
              />
            </>
          )}
        </>
      )}
    </Section>
  );
}

// ---------- One record: where it is, and the next step ----------

function RecordCard({
  record,
  vendorName,
  serviceNames,
  onEdit,
  onRemove,
  cost,
}: {
  record: Outsourcing;
  vendorName: string;
  serviceNames: string[];
  onEdit: () => void;
  onRemove: () => void;
  cost: ReactNode;
}) {
  const send = outsourcingHooks.useSend();
  const markReturned = outsourcingHooks.useMarkReturned();
  const check = outsourcingHooks.useCheck();
  const [returning, setReturning] = useState(false);
  const [count, setCount] = useState(String(record.sentCount));
  const overdue = isOverdueBack(record);

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
    } catch {
      return false;
    }
    toast.success(message);
    return true;
  };

  return (
    <div className={`space-y-1 border-l-2 pl-3 ${record.status === 'checked' ? 'border-accent-600 opacity-70' : 'border-accent-400'}`}>
      <div className="flex items-center gap-2">
        <Truck className="h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
        <Link to={`/vendors/${record.vendorId}`} className="min-w-0 flex-1 truncate font-bold hover:text-accent-300">
          {vendorName}
        </Link>
        <Badge tone={overdue ? 'danger' : OUTSOURCING_STATUS_TONES[record.status]}>{overdue ? 'Overdue back' : outsourcingStatusLabel(record.status)}</Badge>
        {record.status !== 'checked' && <IconButton icon={Pencil} label="Edit" onClick={onEdit} />}
        {record.status === 'to-send' && <IconButton icon={Trash2} label="Cancel sending" onClick={onRemove} />}
      </div>
      {serviceNames.length > 0 && <p className="text-xs text-accent-100">{serviceNames.join(', ')}</p>}
      <p className="text-xs text-muted-300">
        {[
          // The day it's planned to go (James, 2026-12-07), while it's still to send: "Vendor collects Thu 10 Dec 2026"
          [goingOutLabel(record.goingOut), record.status === 'to-send' && record.goingOutDate ? formatDueDate(record.goingOutDate) : ''].filter(Boolean).join(' '),
          comingBackLabel(record.comingBack),
          record.vendorReference ? `their ref ${record.vendorReference}` : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="text-xs text-accent-200">
        {plural(record.sentCount, 'item')}
        {record.sentDate && ` · sent ${formatDueDate(record.sentDate)}`}
        {record.expectedBackDate && record.status !== 'checked' && !record.returnedDate && ` · back by ${formatDueDate(record.expectedBackDate)}`}
        {record.returnedDate && ` · back ${formatDueDate(record.returnedDate)}`}
        {record.returnedCount !== null && `, ${plural(record.returnedCount, 'item')} returned`}
      </p>
      {countMismatch(record) && (
        <p className="text-xs text-warning-300">
          {record.sentCount} went out, {record.returnedCount} came back.
        </p>
      )}

      {/* The next step */}
      {record.status === 'to-send' && (
        <Button icon={Send} onClick={() => run(() => send.mutateAsync({ id: record.id }), `Sent to ${vendorName}; the batch is At vendor`)} loading={send.isPending}>
          Mark as sent today
        </Button>
      )}
      {record.status === 'sent' &&
        (returning ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={async (event: FormEvent) => {
              event.preventDefault();
              const returned = toWholeNumber(count);
              if (returned === null) return;
              if (await run(() => markReturned.mutateAsync({ id: record.id, returnedCount: returned }), 'Marked as returned')) setReturning(false);
            }}
          >
            <Field label={`How many came back? (${record.sentCount} went out)`}>
              <Input type="number" min={0} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} className="!w-28" />
            </Field>
            <Button type="submit" icon={Check} loading={markReturned.isPending}>
              Returned today
            </Button>
            <IconButton icon={X} label="Cancel" onClick={() => setReturning(false)} />
          </form>
        ) : (
          <Button icon={PackageCheck} onClick={() => setReturning(true)}>
            It’s back
          </Button>
        ))}
      {record.status === 'returned' && (
        <Button icon={Check} onClick={() => run(() => check.mutateAsync(record.id), 'Checked in; the batch moves on to Packing')} loading={check.isPending}>
          Checked: move the batch on
        </Button>
      )}
      {cost}
      <NotesSection collection="outsourcing" record={record} placeholder="e.g. Vendor says the stain on the collar won't come out" />
    </div>
  );
}

// ---------- The form: vendor, services, how it goes and comes back, when, expected back, their reference ----------
// (James, 2026-12-07, as the laundry app's Send to vendor: no Suppliers; only the services the chosen vendor does;
// expected back from those services' turnaround with this vendor, else the vendor's usual; the day it's planned to go)

interface RecordValues {
  vendorId: string;
  serviceIds: string[];
  goingOut: VendorGoingOut | null;
  comingBack: VendorComingBack | null;
  goingOutDate: string | null;
  expectedBackDate: string | null;
  vendorReference: string;
}

interface RecordFormProps {
  initial?: Outsourcing;
  batch: Batch;
  vendors: Vendor[];
  services: Service[];
  outsourced: string[];
  onSubmit: (values: RecordValues) => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
}

function RecordForm({ initial, batch, vendors, services, outsourced, onSubmit, onCancel, submitting }: RecordFormProps) {
  const serviceById = new Map(services.map((service) => [service.id, service]));
  const vendorOf = (id: string) => vendors.find((vendor) => vendor.id === id);
  const startVendor = initial?.vendorId ?? suggestedVendorId(outsourced, serviceById);
  const today = toDayString(new Date());
  const toSend = !initial || initial.status === 'to-send'; // The planned day only matters before it goes
  // The batch's outsourced services that this vendor does
  const servicesFor = (id: string) => {
    const vendor = vendorOf(id);
    const available = vendor ? vendorServiceIds(vendor, services) : [];
    return outsourced.filter((serviceId) => available.includes(serviceId));
  };
  // Expected back: the day it goes (or went) + the turnaround
  const autoExpected = (id: string, ids: string[], day: string) => expectedBackFor(initial?.sentDate ?? (day || today), turnaroundFor(vendorOf(id), ids, serviceById)) ?? '';

  const startServices = initial?.serviceIds ?? servicesFor(startVendor);
  const startDay = initial?.goingOutDate ?? (initial ? '' : today);
  const [vendorId, setVendorId] = useState(startVendor);
  const [serviceIds, setServiceIds] = useState<string[]>(startServices);
  const [goingOut, setGoingOut] = useState<string>(initial?.goingOut ?? vendorOf(startVendor)?.goingOut ?? '');
  const [comingBack, setComingBack] = useState<string>(initial?.comingBack ?? vendorOf(startVendor)?.comingBack ?? '');
  const [goingOutDate, setGoingOutDate] = useState(startDay);
  const [expectedBack, setExpectedBack] = useState(initial?.expectedBackDate ?? autoExpected(startVendor, startServices, startDay));
  const [reference, setReference] = useState(initial?.vendorReference ?? '');
  const [error, setError] = useState<string>();

  // Choosing a vendor fills in its usual arrangements, its services among the batch's, and the expected back day
  const chooseVendor = (id: string) => {
    const ids = servicesFor(id);
    setVendorId(id);
    setServiceIds(ids);
    setGoingOut(vendorOf(id)?.goingOut ?? '');
    setComingBack(vendorOf(id)?.comingBack ?? '');
    setExpectedBack(autoExpected(id, ids, goingOutDate));
  };
  const toggleService = (id: string) => {
    const ids = toggleIn(serviceIds, id);
    setServiceIds(ids);
    setExpectedBack(autoExpected(vendorId, ids, goingOutDate));
  };
  const chooseDay = (day: string) => {
    setGoingOutDate(day);
    setExpectedBack(autoExpected(vendorId, serviceIds, day));
  };

  const vendor = vendorOf(vendorId);
  const available = vendor ? vendorServiceIds(vendor, services) : [];
  const vendorServices = services.filter((service) => (available.includes(service.id) && service.status !== 'inactive') || serviceIds.includes(service.id));
  const turnaround = turnaroundFor(vendor, serviceIds, serviceById);

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!vendorId) return setError('Choose the vendor.');
        setError(undefined);
        await onSubmit({
          vendorId,
          serviceIds,
          goingOut: (goingOut || null) as VendorGoingOut | null,
          comingBack: (comingBack || null) as VendorComingBack | null,
          goingOutDate: toSend ? goingOutDate || null : (initial?.goingOutDate ?? null),
          expectedBackDate: expectedBack || null,
          vendorReference: reference,
        });
      }}
    >
      <p className="font-bold text-white">{initial ? 'Edit' : 'Send to vendor'}: {plural(itemCount(batch.itemLines ?? []), 'item')}</p>
      <Field label="Vendor" required error={error} hint={vendor?.turnaroundDays ? `Usually ${plural(vendor.turnaroundDays, 'day')}` : undefined}>
        <Select
          placeholder="Choose a vendor…"
          options={vendors.filter((v) => (v.status !== 'inactive' && v.type !== 'machine-service') || v.id === vendorId).map((v) => ({ value: v.id, label: v.name }))}
          value={vendorId}
          onChange={(e) => chooseVendor(e.target.value)}
        />
      </Field>
      {vendor &&
        (vendorServices.length > 0 ? (
          <fieldset>
            <legend className="mb-1 block text-xs font-medium text-accent-400">What they do</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {vendorServices.map((service) => (
                <CheckChip key={service.id} checked={serviceIds.includes(service.id)} onChange={() => toggleService(service.id)}>
                  {service.name}
                </CheckChip>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="text-xs text-muted-300">No services are set up for {vendor.name} yet: a service's Done by, or the vendor's prices.</p>
        ))}
      <FieldRow>
        <Field label="Going out">
          <Select placeholder="Not set" options={GOING_OUT_OPTIONS} value={goingOut} onChange={(e) => setGoingOut(e.target.value)} />
        </Field>
        <Field label="Coming back">
          <Select placeholder="Not set" options={COMING_BACK_OPTIONS} value={comingBack} onChange={(e) => setComingBack(e.target.value)} />
        </Field>
      </FieldRow>
      <FieldRow>
        {toSend && (
          <Field label="Going out on" hint="When the vendor collects it, or we deliver it">
            <Input type="date" min={initial ? undefined : today} value={goingOutDate} onChange={(e) => chooseDay(e.target.value)} />
          </Field>
        )}
        <Field label="Expected back" hint={turnaround ? `${plural(turnaround, 'day')} from the day it goes${serviceIds.length ? ', for these services' : ''}` : 'Optional'}>
          <Input type="date" value={expectedBack} onChange={(e) => setExpectedBack(e.target.value)} />
        </Field>
      </FieldRow>
      <Field label="Their reference">
        <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={initial ? 'Save' : 'Ready to send'} />
    </form>
  );
}
