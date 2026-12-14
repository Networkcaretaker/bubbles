import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Booking } from '../../types/booking_interface';
import type { Client } from '../../types/client_interface';
import { AddressFields } from '../../components/forms/AddressFields';
import { Choice, Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { BOOKING_ARRIVAL_OPTIONS, BOOKING_RETURN_OPTIONS, BOOKING_TIME_OPTIONS, needsAddress } from '../../functions/booking_functions';
import { isValidEmail, numberToText, toPositiveWholeNumber } from '../../functions/shared_functions';

export type BookingFormValues = Pick<
  Booking,
  'name' | 'email' | 'phone' | 'clientId' | 'arrival' | 'handBack' | 'date' | 'time' | 'address' | 'bagsCount' | 'details'
>;

interface FormProps {
  initial?: Booking; // Missing = a new booking
  clients: Client[];
  onSubmit: (values: BookingFormValues) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

// New booking, and editing one on its page. Choosing a client fills in their details, which can be changed for this
// booking; without one it's for someone who isn't a client yet.
export default function Form({ initial, clients, onSubmit, onCancel, submitLabel = 'Save', submitting = false }: FormProps) {
  const [values, setValues] = useState<Omit<BookingFormValues, 'bagsCount'>>({
    name: initial?.name ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    clientId: initial?.clientId ?? null,
    arrival: initial?.arrival ?? 'pickup',
    handBack: initial?.handBack ?? 'deliver',
    date: initial?.date ?? '',
    time: initial?.time ?? 'any',
    address: initial?.address ?? {},
    details: initial?.details ?? '',
  });
  const [bags, setBags] = useState(numberToText(initial?.bagsCount));
  const [errors, setErrors] = useState<{ name?: string; email?: string; phone?: string; date?: string; bags?: string }>({});
  const set = (changes: Partial<typeof values>) => setValues((current) => ({ ...current, ...changes }));

  // Every client but the inactive ones, plus the booking's own
  const choosable = clients.filter((client) => client.status !== 'inactive' || client.id === initial?.clientId);
  const chooseClient = (id: string) => {
    const client = clients.find((entry) => entry.id === id);
    if (!client) return set({ clientId: null });
    set({ clientId: client.id, name: client.name, email: client.email ?? '', phone: client.phone ?? '', address: client.address ?? {} });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const bagsCount = bags.trim() ? toPositiveWholeNumber(bags) : null;
    const email = values.email.trim();
    const phone = values.phone.trim();
    const found: typeof errors = {};
    if (!values.name.trim()) found.name = 'Enter a name';
    if (email && !isValidEmail(email)) found.email = 'Enter a valid email address';
    if (!values.clientId && !email && !phone) found.phone = 'Enter a phone number or an email';
    if (!values.date) found.date = 'Choose a day';
    if (bags.trim() && bagsCount === null) found.bags = 'A whole number, or leave it empty';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    await onSubmit({
      ...values,
      name: values.name.trim(),
      email,
      phone,
      address: needsAddress(values) ? values.address : {},
      bagsCount,
      details: values.details.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Client" hint="Fills in their details">
          <Select
            placeholder="Not a client yet"
            options={choosable.map((client) => ({ value: client.id, label: client.name }))}
            value={values.clientId ?? ''}
            onChange={(e) => chooseClient(e.target.value)}
          />
        </Field>
        <Field label="Name" required error={errors.name}>
          <Input value={values.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={Boolean(errors.name)} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Phone" error={errors.phone}>
          <Input type="tel" value={values.phone} onChange={(e) => set({ phone: e.target.value })} aria-invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input type="email" value={values.email} onChange={(e) => set({ email: e.target.value })} aria-invalid={Boolean(errors.email)} />
        </Field>
      </FieldRow>

      <Choice label="How it gets here" options={BOOKING_ARRIVAL_OPTIONS} value={values.arrival} onChange={(arrival) => set({ arrival })} />
      <FieldRow>
        <Field label={values.arrival === 'pickup' ? 'Pickup day' : 'Drop-off day'} required error={errors.date}>
          <Input type="date" value={values.date} onChange={(e) => set({ date: e.target.value })} aria-invalid={Boolean(errors.date)} />
        </Field>
        <Field label="Bags" hint="Roughly, if they know" error={errors.bags}>
          <Input type="number" min={1} inputMode="numeric" value={bags} onChange={(e) => setBags(e.target.value)} aria-invalid={Boolean(errors.bags)} />
        </Field>
      </FieldRow>
      <Choice label="Time" options={BOOKING_TIME_OPTIONS} value={values.time} onChange={(time) => set({ time })} />
      <Choice label="How it goes back" options={BOOKING_RETURN_OPTIONS} value={values.handBack} onChange={(handBack) => set({ handBack })} />
      {needsAddress(values) && <AddressFields value={values.address} onChange={(address) => set({ address })} />}
      <Field label="Details" hint="What it is, and anything we should know">
        <Textarea value={values.details} onChange={(e) => set({ details: e.target.value })} placeholder="e.g. Bedding for 3 bedrooms, ring the bell twice" />
      </Field>

      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
