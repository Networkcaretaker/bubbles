import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Supplier, SupplierBuying, SupplierStatus } from '../../types/supplier_interface';
import type { VendorPaymentMethod } from '../../types/vendor_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { isValidEmail } from '../../functions/shared_functions';
import { VENDOR_PAYMENT_OPTIONS } from '../../functions/vendor_functions';
import { SUPPLIER_BUYING_OPTIONS } from '../../functions/supplier_functions';

// ---------- Details: name, status, NIF (also used to add a supplier) ----------

export type SupplierDetailsValues = Pick<Supplier, 'name' | 'status' | 'taxId'>;

export function SupplierDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<SupplierDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError('Enter the company or shop name');
      return;
    }
    await onSubmit({ ...values, name: values.name.trim(), taxId: values.taxId.trim().toUpperCase() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={nameError}>
        <Input placeholder="e.g. Mercadona" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(nameError)} />
      </Field>
      <FieldRow>
        <Field label="Status" hint="Inactive suppliers are kept but not offered for new purchases">
          <Select options={STATUS_OPTIONS} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value as SupplierStatus })} />
        </Field>
        <Field label="NIF / tax ID">
          <Input placeholder="e.g. B12345678" value={values.taxId} onChange={(e) => setValues({ ...values, taxId: e.target.value })} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Contact info: the company's phone, email, website and address (people are linked contacts) ----------

export type SupplierContactValues = Pick<Supplier, 'phone' | 'email' | 'website' | 'address'>;

export function SupplierContactForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<SupplierContactValues>) {
  const [values, setValues] = useState(initial);
  const [emailError, setEmailError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const email = values.email.trim();
    if (email && !isValidEmail(email)) {
      setEmailError('Enter a valid email address');
      return;
    }
    await onSubmit({ ...values, email, phone: values.phone.trim(), website: values.website.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Phone">
          <Input type="tel" value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
        </Field>
        <Field label="Email" error={emailError}>
          <Input type="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} aria-invalid={Boolean(emailError)} />
        </Field>
      </FieldRow>
      <Field label="Website" hint="Handy for online orders">
        <Input type="url" placeholder="e.g. www.example.es" value={values.website} onChange={(e) => setValues({ ...values, website: e.target.value })} />
      </Field>
      <AddressFields value={values.address} onChange={(address) => setValues({ ...values, address })} />
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Usually: how we buy and how we pay ----------

export type SupplierUsualValues = Pick<Supplier, 'buying' | 'paymentMethod'>;

export function SupplierUsualForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<SupplierUsualValues>) {
  const [buying, setBuying] = useState(initial.buying ?? '');
  const [paymentMethod, setPaymentMethod] = useState(initial.paymentMethod ?? '');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit({ buying: (buying || null) as SupplierBuying | null, paymentMethod: (paymentMethod || null) as VendorPaymentMethod | null });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="How we buy">
          <Select placeholder="Not set" options={SUPPLIER_BUYING_OPTIONS} value={buying} onChange={(e) => setBuying(e.target.value)} />
        </Field>
        <Field label="Usual payment">
          <Select placeholder="Not set" options={VENDOR_PAYMENT_OPTIONS} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
