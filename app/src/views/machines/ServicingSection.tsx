import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Section } from '../../components/ui/Card';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { IconButton } from '../../components/ui/IconButton';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, Spinner } from '../../components/ui/States';
import { servicingHooks } from '../../hooks/machineHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import { MACHINE_SERVICE_KIND_OPTIONS, machineServiceKindLabel } from '../../functions/machine_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { todayString } from '../../functions/quote_functions';
import { formatDay } from '../../functions/shared_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import type { Machine, MachineService, MachineServiceKind } from '../../types/machine_interface';
import type { Vendor } from '../../types/vendor_interface';

type ServiceValues = Omit<MachineService, 'id' | 'machineId' | 'timestamp' | 'createdBy' | 'updatedBy'>;

// A machine's service visits and repairs (James, 2026-12-12), newest first: who did it (a vendor), when, what, the cost
// and their invoice, and when the next service is due. Add, change or delete them here.
export function ServicingSection({ machine }: { machine: Machine }) {
  const records = servicingHooks.useForMachine(machine.id);
  const { data: vendors = [] } = vendorHooks.useList();
  const create = servicingHooks.useCreate();
  const update = servicingHooks.useUpdate();
  const remove = servicingHooks.useRemove();
  const [editing, setEditing] = useState<MachineService | 'new' | null>(null);

  const list = records.data ?? [];
  const vendorName = (id: string | null) => (id ? (vendors.find((vendor) => vendor.id === id)?.name ?? 'Deleted vendor') : 'In-house');
  // The latest record's next due date
  const nextDue = list.find((record) => record.nextDue)?.nextDue ?? null;
  const overdue = Boolean(nextDue && nextDue < todayString());

  const save = async (values: ServiceValues) => {
    try {
      if (editing && editing !== 'new') await update.mutateAsync({ id: editing.id, changes: values });
      else await create.mutateAsync({ ...values, machineId: machine.id });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    await records.refetch();
    toast.success(editing === 'new' ? 'Service record added' : 'Service record saved');
    setEditing(null);
  };

  const removeRecord = async (record: MachineService) => {
    const confirmed = await confirmDialog({ title: `Delete the ${machineServiceKindLabel(record.kind).toLowerCase()} of ${formatDay(record.date)}?`, confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(record.id);
    } catch {
      return;
    }
    await records.refetch();
    toast.success('Service record deleted');
  };

  return (
    <Section
      title={`Servicing${list.length ? ` (${list.length})` : ''}`}
      actions={<IconButton icon={editing === 'new' ? X : Plus} label={editing === 'new' ? 'Cancel' : 'Add a service or repair'} active={editing === 'new'} onClick={() => setEditing(editing === 'new' ? null : 'new')} />}
    >
      {nextDue && (
        <p className={overdue ? 'text-warning-300' : 'text-accent-200'}>
          Next service due {formatDay(nextDue)}
          {overdue && ' (overdue)'}
        </p>
      )}
      {editing === 'new' && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <ServiceForm vendors={vendors} onSubmit={save} onCancel={() => setEditing(null)} submitting={create.isPending} submitLabel="Add" />
        </div>
      )}
      {records.isLoading && <Spinner className="h-5 w-5" />}
      {records.error && <ErrorState message={records.error.message} onRetry={() => records.refetch()} />}
      {!records.isLoading && !records.error && list.length === 0 && editing !== 'new' && <p className="text-muted-300">No services or repairs recorded yet. Use + to add one.</p>}
      {list.map((record) =>
        editing !== 'new' && editing?.id === record.id ? (
          <div key={record.id} className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <ServiceForm initial={record} vendors={vendors} onSubmit={save} onCancel={() => setEditing(null)} submitting={update.isPending} />
          </div>
        ) : (
          <div key={record.id} className="flex items-start gap-2 border-l-2 border-accent-400 pl-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-bold text-white">
                {formatDay(record.date)} · {machineServiceKindLabel(record.kind)} <Badge tone={record.kind === 'repair' ? 'warning' : 'brand'}>{vendorName(record.vendorId)}</Badge>
              </p>
              <p>{record.description}</p>
              <p className="text-xs text-muted-300">
                {[record.cost != null ? `${formatEuro(record.cost)} without IVA` : '', record.reference ? `Ref ${record.reference}` : '', record.nextDue ? `next due ${formatDay(record.nextDue)}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {record.vendorId && vendors.some((vendor) => vendor.id === record.vendorId) && (
                <Link to={`/vendors/${record.vendorId}`} className="text-xs text-accent-300 hover:text-white">
                  Open {vendorName(record.vendorId)}
                </Link>
              )}
              {record.note && <p className="text-xs text-accent-100">{record.note}</p>}
            </div>
            <IconButton icon={Pencil} label="Change" onClick={() => setEditing(record)} />
            <IconButton icon={Trash2} label="Delete" onClick={() => removeRecord(record)} disabled={remove.isPending} />
          </div>
        ),
      )}
    </Section>
  );
}

function ServiceForm({ initial, vendors, onSubmit, onCancel, submitting, submitLabel = 'Save' }: {
  initial?: MachineService;
  vendors: Vendor[];
  onSubmit: (values: ServiceValues) => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel?: string;
}) {
  const [date, setDate] = useState(initial?.date ?? todayString());
  const [kind, setKind] = useState<MachineServiceKind>(initial?.kind ?? 'service');
  const [vendorId, setVendorId] = useState(initial?.vendorId ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [cost, setCost] = useState(initial?.cost != null ? String(initial.cost) : '');
  const [reference, setReference] = useState(initial?.reference ?? '');
  const [nextDue, setNextDue] = useState(initial?.nextDue ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [errors, setErrors] = useState<{ date?: string; description?: string; cost?: string }>({});

  // Machine service vendors first, then the rest; inactive ones only when already chosen
  const options = [...vendors]
    .filter((vendor) => vendor.status !== 'inactive' || vendor.id === vendorId)
    .sort((a, b) => Number(b.type === 'machine-service') - Number(a.type === 'machine-service') || a.name.localeCompare(b.name))
    .map((vendor) => ({ value: vendor.id, label: vendor.name }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const amount = cost.trim() === '' ? null : Number(cost.replace(',', '.'));
    const found = {
      date: date ? undefined : 'Choose the day',
      description: description.trim() ? undefined : 'Say what was done',
      cost: amount === null || (Number.isFinite(amount) && amount >= 0) ? undefined : 'Enter an amount, e.g. 180 or 180.50',
    };
    setErrors(found);
    if (found.date || found.description || found.cost) return;
    onSubmit({
      date,
      kind,
      vendorId: vendorId || null,
      description: description.trim(),
      cost: amount === null ? null : Math.round(amount * 100) / 100,
      reference: reference.trim(),
      nextDue: nextDue || null,
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Date" required error={errors.date}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
        </Field>
        <Field label="Kind">
          <Select options={MACHINE_SERVICE_KIND_OPTIONS} value={kind} onChange={(e) => setKind(e.target.value as MachineServiceKind)} />
        </Field>
      </FieldRow>
      <Field label="Done by" hint="A vendor (Machine service & repair first), or leave it for in-house">
        <Select placeholder="In-house" options={options} value={vendorId} onChange={(e) => setVendorId(e.target.value)} />
      </Field>
      <Field label="What was done" required error={errors.description}>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={Boolean(errors.description)} placeholder="e.g. Annual service, new door seal" />
      </Field>
      <FieldRow>
        <Field label="Cost (without IVA)" error={errors.cost}>
          <Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} aria-invalid={Boolean(errors.cost)} placeholder="€" />
        </Field>
        <Field label="Invoice or reference">
          <Input value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
      </FieldRow>
      <Field label="Next service due" hint="Optional">
        <Input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
      </Field>
      <Field label="Note">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
