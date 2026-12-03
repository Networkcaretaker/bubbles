import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { STAFF_STATUS_OPTIONS } from '../../functions/staff_functions';
import { toPositiveNumber } from '../../functions/shared_functions';
import { userHooks } from '../../hooks/userHooks';
import { staffHooks } from '../../hooks/staffHooks';
import type { StaffPrivate, StaffStatus, StaffValues } from '../../types/staff_interface';

// A staff member: which user they are, then their work details (also used to add one). The user's name, phone and
// email stay on the user record. `staffId` = the one being edited, so its own user still shows as free.
export function StaffForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting, staffId }: SectionFormProps<StaffValues> & { staffId?: string }) {
  const { data: users } = userHooks.useList();
  const { data: staff } = staffHooks.useList();
  const [values, setValues] = useState(initial);
  const [hours, setHours] = useState(initial.contractHours === null ? '' : String(initial.contractHours));
  const [errors, setErrors] = useState<{ user?: string; hours?: string; finish?: string }>({});
  const set = (changes: Partial<StaffValues>) => setValues((current) => ({ ...current, ...changes }));

  // Users who aren't staff yet (client logins are never staff)
  const taken = new Set((staff ?? []).filter((member) => member.id !== staffId).map((member) => member.userId));
  const userOptions = (users ?? [])
    .filter((user) => user.role !== 'client' && !taken.has(user.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((user) => ({ value: user.id, label: `${user.name} (${user.email})` }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const contractHours = hours.trim() ? toPositiveNumber(hours) : null;
    const found = {
      user: values.userId ? undefined : 'Choose the user',
      hours: hours.trim() && contractHours === null ? 'Enter a number of hours, e.g. 40' : undefined,
      finish: values.startDate && values.finishDate && values.finishDate < values.startDate ? 'Has to be after the start date' : undefined,
    };
    setErrors(found);
    if (found.user || found.hours || found.finish) return;
    await onSubmit({ ...values, contractHours });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="User" required error={errors.user} hint="Name, phone and email come from their user (Admin → Users)">
        <Select placeholder="Choose…" options={userOptions} value={values.userId} onChange={(e) => set({ userId: e.target.value })} aria-invalid={Boolean(errors.user)} />
      </Field>
      <FieldRow>
        <Field label="Started on">
          <Input type="date" value={values.startDate ?? ''} onChange={(e) => set({ startDate: e.target.value || null })} />
        </Field>
        <Field label="Finished on" error={errors.finish} hint="If they've left, for reference">
          <Input type="date" value={values.finishDate ?? ''} onChange={(e) => set({ finishDate: e.target.value || null })} aria-invalid={Boolean(errors.finish)} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Contracted hours a week" error={errors.hours} hint="Optional">
          <Input inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="e.g. 40" aria-invalid={Boolean(errors.hours)} />
        </Field>
        <Field label="Status" hint="Left: off the Timeclock, their hours are kept">
          <Select options={STAFF_STATUS_OPTIONS} value={values.status} onChange={(e) => set({ status: e.target.value as StaffStatus })} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// Rate, ID numbers and notes: only owners, managers and the staff member themselves can see them
export function PrivateForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<StaffPrivate>) {
  const [values, setValues] = useState(initial);
  const [rate, setRate] = useState(initial.hourlyRate === null ? '' : String(initial.hourlyRate));
  const [error, setError] = useState<string>();
  const set = (changes: Partial<StaffPrivate>) => setValues((current) => ({ ...current, ...changes }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const typed = Number(rate.trim().replace(',', '.'));
    const hourlyRate = rate.trim() && Number.isFinite(typed) && typed > 0 ? Math.round(typed * 100) / 100 : null; // Cents kept
    if (rate.trim() && hourlyRate === null) return setError('Enter an amount, e.g. 9.50');
    setError(undefined);
    await onSubmit({ ...values, hourlyRate });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Hourly rate (€)" error={error}>
          <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 9.50" aria-invalid={Boolean(error)} />
        </Field>
        <Field label="ID number (DNI / NIE)">
          <Input value={values.idNumber} onChange={(e) => set({ idNumber: e.target.value })} />
        </Field>
      </FieldRow>
      <Field label="Social security number (NSS)">
        <Input value={values.socialSecurityNumber} onChange={(e) => set({ socialSecurityNumber: e.target.value })} />
      </Field>
      <Field label="Notes">
        <textarea
          rows={3}
          value={values.notes}
          onChange={(e) => set({ notes: e.target.value })}
          className="w-full rounded border border-accent-500 bg-brand-800/70 px-3 py-2 text-accent-50 placeholder:text-muted-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
