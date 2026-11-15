import { useState } from 'react';
import type { FormEvent } from 'react';
import type {
  Vendor,
  VendorComingBack,
  VendorGoingOut,
  VendorPaymentMethod,
  VendorStatus,
  VendorType,
} from '../../types/vendor_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { toPositiveNumber } from '../../functions/equipment_functions';
import {
  COMING_BACK_OPTIONS,
  GOING_OUT_OPTIONS,
  VENDOR_PAYMENT_OPTIONS,
  VENDOR_TYPE_OPTIONS,
} from '../../functions/vendor_functions';

interface SectionFormProps<Values> {
  initial: Values;
  onSubmit: (values: Values) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

// ---------- Details: name, type, status, NIF (also used to add a vendor) ----------

export type VendorDetailsValues = Pick<Vendor, 'name' | 'type' | 'status' | 'taxId'>;

export function VendorDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<VendorDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError('Enter the company name');
      return;
    }
    await onSubmit({ ...values, name: values.name.trim(), taxId: values.taxId.trim().toUpperCase() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={nameError}>
        <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(nameError)} />
      </Field>
      <FieldRow>
        <Field label="Type">
          <Select options={VENDOR_TYPE_OPTIONS} value={values.type} onChange={(e) => setValues({ ...values, type: e.target.value as VendorType })} />
        </Field>
        <Field label="Status" hint="Inactive vendors are kept but not offered for new work">
          <Select options={STATUS_OPTIONS} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value as VendorStatus })} />
        </Field>
      </FieldRow>
      <Field label="NIF / tax ID">
        <Input placeholder="e.g. B12345678" value={values.taxId} onChange={(e) => setValues({ ...values, taxId: e.target.value })} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Contact: person, phone, email, address ----------

export type VendorContactValues = Pick<Vendor, 'contactPerson' | 'phone' | 'email' | 'address'>;

export function VendorContactForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<VendorContactValues>) {
  const [values, setValues] = useState(initial);
  const [emailError, setEmailError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const email = values.email.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      setEmailError('Enter a valid email address');
      return;
    }
    await onSubmit({ ...values, email, phone: values.phone.trim(), contactPerson: values.contactPerson.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Contact person">
        <Input value={values.contactPerson} onChange={(e) => setValues({ ...values, contactPerson: e.target.value })} />
      </Field>
      <FieldRow>
        <Field label="Phone">
          <Input type="tel" value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
        </Field>
        <Field label="Email" error={emailError}>
          <Input
            type="email"
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
            aria-invalid={Boolean(emailError)}
          />
        </Field>
      </FieldRow>
      <AddressFields value={values.address} onChange={(address) => setValues({ ...values, address })} />
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Usual arrangements: logistics, turnaround, payment ----------

export type VendorArrangementValues = Pick<Vendor, 'goingOut' | 'comingBack' | 'turnaroundDays' | 'paymentMethod'>;

export function VendorArrangementsForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<VendorArrangementValues>) {
  const [goingOut, setGoingOut] = useState(initial.goingOut ?? '');
  const [comingBack, setComingBack] = useState(initial.comingBack ?? '');
  const [paymentMethod, setPaymentMethod] = useState(initial.paymentMethod ?? '');
  const [days, setDays] = useState(initial.turnaroundDays === null ? '' : String(initial.turnaroundDays));
  const [daysError, setDaysError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = toPositiveNumber(days);
    if (days.trim() && parsed === null) {
      setDaysError('Enter a number of days above 0, or leave it empty');
      return;
    }
    setDaysError(undefined);
    await onSubmit({
      goingOut: (goingOut || null) as VendorGoingOut | null,
      comingBack: (comingBack || null) as VendorComingBack | null,
      turnaroundDays: parsed === null ? null : Math.round(parsed),
      paymentMethod: (paymentMethod || null) as VendorPaymentMethod | null,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Going out">
          <Select placeholder="Not set" options={GOING_OUT_OPTIONS} value={goingOut} onChange={(e) => setGoingOut(e.target.value)} />
        </Field>
        <Field label="Coming back">
          <Select placeholder="Not set" options={COMING_BACK_OPTIONS} value={comingBack} onChange={(e) => setComingBack(e.target.value)} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Usual turnaround (days)" error={daysError}>
          <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} aria-invalid={Boolean(daysError)} />
        </Field>
        <Field label="Usual payment">
          <Select placeholder="Not set" options={VENDOR_PAYMENT_OPTIONS} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
