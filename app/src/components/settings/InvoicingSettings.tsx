import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, Building2, CreditCard, FileText, Mail, MapPin, Pencil, Phone, X } from 'lucide-react';
import type { InvoicingSettings as Values } from '../../types/invoice_interface';
import { DetailRow, Section } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { Field, FieldRow, FormActions, Input, Textarea } from '../ui/Form';
import { ErrorState, LoadingState } from '../ui/States';
import { AddressFields } from '../forms/AddressFields';
import { formatAddress } from '../../functions/shared_functions';
import { missingIssuerDetails } from '../../functions/invoice_functions';
import { settingsHooks } from '../../hooks/invoiceHooks';
import { toast } from '../../stores/toastStore';

// The laundry's own details printed on every invoice (Phase 10a). Each invoice keeps a copy from when it was issued.
export default function InvoicingSettings() {
  const query = settingsHooks.useInvoicing();
  const save = settingsHooks.useSaveInvoicing();
  const [editing, setEditing] = useState(false);

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState message={query.error?.message ?? 'Couldn’t load the invoice details.'} onRetry={() => query.refetch()} />;
  const settings = query.data;
  const missing = missingIssuerDetails(settings);

  const handleSave = async (values: Values) => {
    try {
      await save.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Invoice details saved');
    setEditing(false);
  };

  return (
    <Section
      title="Your invoice details"
      actions={
        editing ? <IconButton icon={X} label="Cancel" active onClick={() => setEditing(false)} /> : <IconButton icon={Pencil} label="Edit invoice details" onClick={() => setEditing(true)} />
      }
    >
      {editing ? (
        <InvoicingForm initial={settings} onSubmit={handleSave} onCancel={() => setEditing(false)} submitting={save.isPending} />
      ) : (
        <>
          {missing.length > 0 && (
            <p className="flex items-center gap-1 text-warning-300">
              <AlertTriangle className="h-4 w-4 shrink-0" /> Invoices can’t be issued until the {missing.join(', ')} {missing.length === 1 ? 'is' : 'are'} added.
            </p>
          )}
          <DetailRow icon={Building2}>
            <span className="font-bold">{settings.legalName || '—'}</span>
            {settings.tradeName && <span className="text-muted-300"> · trading as {settings.tradeName}</span>}
          </DetailRow>
          <DetailRow icon={FileText}>NIF / CIF {settings.taxId || '—'}</DetailRow>
          <DetailRow icon={MapPin}>{formatAddress(settings.address)}</DetailRow>
          {settings.email && <DetailRow icon={Mail}>{settings.email}</DetailRow>}
          {settings.phone && <DetailRow icon={Phone}>{settings.phone}</DetailRow>}
          {settings.iban && <DetailRow icon={CreditCard}>IBAN {settings.iban}</DetailRow>}
          {settings.footer && <p className="whitespace-pre-line text-muted-300">{settings.footer}</p>}
          <p className="pt-1 text-xs text-muted-300">Printed on every new invoice. Invoices already issued keep the details they were issued with.</p>
        </>
      )}
    </Section>
  );
}

interface FormProps {
  initial: Values;
  onSubmit: (values: Values) => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
}

function InvoicingForm({ initial, onSubmit, onCancel, submitting }: FormProps) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string>();
  const set = (field: keyof Omit<Values, 'address'>) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues({ ...values, [field]: event.target.value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.legalName.trim()) return setError('Enter the legal name, e.g. Lavafast S.L.');
    setError(undefined);
    await onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Legal name" required error={error}>
          <Input value={values.legalName} onChange={set('legalName')} aria-invalid={Boolean(error)} />
        </Field>
        <Field label="Trading name" hint="Optional, if different">
          <Input value={values.tradeName} onChange={set('tradeName')} />
        </Field>
      </FieldRow>
      <Field label="NIF / CIF" required>
        <Input value={values.taxId} onChange={set('taxId')} placeholder="e.g. B12345678" />
      </Field>
      <AddressFields value={values.address} onChange={(address) => setValues({ ...values, address })} />
      <FieldRow>
        <Field label="Email">
          <Input type="email" value={values.email} onChange={set('email')} />
        </Field>
        <Field label="Phone">
          <Input value={values.phone} onChange={set('phone')} />
        </Field>
      </FieldRow>
      <Field label="IBAN" hint="For clients who pay by transfer">
        <Input value={values.iban} onChange={set('iban')} />
      </Field>
      <Field label="Footer" hint="Printed at the bottom of each invoice, e.g. payment instructions">
        <Textarea rows={2} value={values.footer} onChange={set('footer')} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
