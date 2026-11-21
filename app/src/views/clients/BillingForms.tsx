import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Client, PaymentTerms } from '../../types/client_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { PAYMENT_DAY_OPTIONS, PAYMENT_TERMS_OPTIONS, paymentDayFromText } from '../../functions/client_functions';
import { isValidEmail } from '../../functions/shared_functions';

// ---------- Billing: payment terms, payment day, invoice email ----------

export type BillingValues = Required<Pick<Client, 'paymentTerms' | 'paymentDay' | 'invoiceEmail' | 'taxId' | 'invoiceName'>>;

export function BillingForm({ initial, onSubmit, onCancel, submitting, fallbackHint }: SectionFormProps<BillingValues> & { fallbackHint: string }) {
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(initial.paymentTerms);
  const [paymentDay, setPaymentDay] = useState(initial.paymentDay === null ? '' : String(initial.paymentDay));
  const [invoiceEmail, setInvoiceEmail] = useState(initial.invoiceEmail);
  const [taxId, setTaxId] = useState(initial.taxId);
  const [invoiceName, setInvoiceName] = useState(initial.invoiceName);
  const [errors, setErrors] = useState<{ day?: string; email?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (paymentTerms === 'fixed-date' && !paymentDay) next.day = 'Choose the day they pay';
    const email = invoiceEmail.trim();
    if (email && !isValidEmail(email)) next.email = 'Enter a valid email address';
    setErrors(next);
    if (Object.keys(next).length) return;
    await onSubmit({
      paymentTerms,
      // The day only applies to fixed-date clients
      paymentDay: paymentTerms === 'fixed-date' ? paymentDayFromText(paymentDay) : null,
      invoiceEmail: email,
      taxId: taxId.trim().toUpperCase().replace(/\s+/g, ''),
      invoiceName: invoiceName.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Payment terms" hint={PAYMENT_TERMS_OPTIONS.find((option) => option.value === paymentTerms)?.description}>
          <Select options={PAYMENT_TERMS_OPTIONS} value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value as PaymentTerms)} />
        </Field>
        {paymentTerms === 'fixed-date' && (
          <Field label="Day of the month" required error={errors.day}>
            <Select placeholder="Choose…" options={PAYMENT_DAY_OPTIONS} value={paymentDay} onChange={(e) => setPaymentDay(e.target.value)} aria-invalid={Boolean(errors.day)} />
          </Field>
        )}
      </FieldRow>
      <FieldRow>
        <Field label="Tax number (NIF / CIF / VAT)" hint="Needed for a full invoice">
          <Input value={taxId} onChange={(e) => setTaxId(e.target.value)} placeholder="e.g. B12345678" />
        </Field>
        <Field label="Name on invoices" hint="The legal name, if different from the client’s name">
          <Input value={invoiceName} onChange={(e) => setInvoiceName(e.target.value)} />
        </Field>
      </FieldRow>
      <Field label="Invoice email" error={errors.email} hint={fallbackHint}>
        <Input type="email" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Walk-in quick add: name + phone ----------

export interface WalkInValues {
  name: string;
  phone: string;
}

export function WalkInForm({ onSubmit, onCancel, submitting }: Omit<SectionFormProps<WalkInValues>, 'initial'>) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Enter their name');
      return;
    }
    await onSubmit({ name: name.trim(), phone: phone.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={nameError}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} autoFocus />
        </Field>
        <Field label="Phone">
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
      </FieldRow>
      <p className="text-xs text-muted-300">
        Adds an Individual client who pays on collection, with a "General" Client Job. Full details can be added later.
      </p>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Add walk-in" />
    </form>
  );
}
