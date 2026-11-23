import { useState } from 'react';
import type { FormEvent } from 'react';
import type { AppUser, NameDisplay, UserRole } from '../../types/user_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { NAME_DISPLAY_OPTIONS, ROLE_OPTIONS, displayNameFrom, nameParts } from '../../functions/user_functions';
import { isValidEmail } from '../../functions/shared_functions';
import { WhatsApp } from '../../components/ui/IconSets';

export interface UserFormValues {
  nameFirst: string;
  nameLast: string;
  nameDisplay: NameDisplay;
  email: string;
  phone: string;
  whatsapp: boolean; // The phone number has WhatsApp
  role: UserRole;
  password: string;
}

interface FormProps {
  mode: 'create' | 'edit';
  initial?: Partial<AppUser>;
  onSubmit: (values: UserFormValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  roleLocked?: boolean; // e.g. people can't change their own role
}

type Errors = Partial<Record<keyof UserFormValues | 'confirmPassword', string>>;

export default function Form({
  mode,
  initial,
  onSubmit,
  onCancel,
  submitting = false,
  roleLocked = false,
}: FormProps) {
  const [values, setValues] = useState<UserFormValues>({
    ...nameParts(initial ?? {}),
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    whatsapp: initial?.whatsapp ?? false,
    role: initial?.role ?? 'operator',
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const set = (field: keyof UserFormValues) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const validate = (): Errors => {
    const found: Errors = {};
    if (!values.nameFirst.trim()) found.nameFirst = 'Enter a first name';
    if (mode === 'create') {
      if (!isValidEmail(values.email.trim())) found.email = 'Enter a valid email address';
      if (values.password.length < 6) found.password = 'Use at least 6 characters';
      if (confirmPassword !== values.password) found.confirmPassword = "Passwords don't match";
    }
    return found;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const hasPhone = Boolean(values.phone.trim());
    await onSubmit({
      ...values,
      nameFirst: values.nameFirst.trim(),
      nameLast: values.nameLast.trim(),
      email: values.email.trim(),
      whatsapp: hasPhone && values.whatsapp, // No number, no WhatsApp
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="First name" required error={errors.nameFirst}>
          <Input
            value={values.nameFirst}
            onChange={(e) => set('nameFirst')(e.target.value)}
            autoComplete="off"
            aria-invalid={Boolean(errors.nameFirst)}
          />
        </Field>
        <Field label="Last name">
          <Input value={values.nameLast} onChange={(e) => set('nameLast')(e.target.value)} autoComplete="off" />
        </Field>
      </FieldRow>

      <Field
        label="Show name as"
        hint={values.nameFirst.trim() ? `Shown in the app as “${displayNameFrom(values.nameFirst, values.nameLast, values.nameDisplay)}”` : undefined}
      >
        <Select options={NAME_DISPLAY_OPTIONS} value={values.nameDisplay} onChange={(e) => set('nameDisplay')(e.target.value)} />
      </Field>

      <FieldRow>
        <Field
          label="Email"
          required={mode === 'create'}
          error={errors.email}
          hint={mode === 'edit' ? 'Used to sign in, so it can’t be changed' : 'Used to sign in. It can’t be changed later.'}
        >
          <Input
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(e) => set('email')(e.target.value)}
            disabled={mode === 'edit'}
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field
          label="Phone"
          hint={values.phone.trim() ? (values.whatsapp ? 'Has WhatsApp on this number' : 'No WhatsApp on this number') : undefined}
        >
          <div className="flex gap-2">
            <Input type="tel" value={values.phone} onChange={(e) => set('phone')(e.target.value)} />
            {/* On: the number has WhatsApp, so the user page shows the WhatsApp button */}
            <button
              type="button"
              title={values.whatsapp ? 'Has WhatsApp (tap to turn off)' : 'No WhatsApp (tap to turn on)'}
              aria-label="Has WhatsApp"
              aria-pressed={values.whatsapp}
              disabled={!values.phone.trim()}
              onClick={() => setValues((current) => ({ ...current, whatsapp: !current.whatsapp }))}
              className={`shrink-0 rounded border px-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                values.whatsapp && values.phone.trim()
                  ? 'border-success-500 bg-success-500/20 text-success-400'
                  : 'border-accent-500 bg-brand-800/70 text-accent-500 hover:text-accent-300'
              }`}
            >
              <WhatsApp className="h-5 w-5" />
            </button>
          </div>
        </Field>
      </FieldRow>

      <Field label="Role" hint={roleLocked ? 'You can’t change your own role' : undefined}>
        <Select
          options={ROLE_OPTIONS}
          value={values.role}
          onChange={(e) => set('role')(e.target.value)}
          disabled={roleLocked}
        />
      </Field>

      {mode === 'create' && (
        <FieldRow>
          <Field label="Password" required error={errors.password}>
            <Input
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => set('password')(e.target.value)}
              aria-invalid={Boolean(errors.password)}
            />
          </Field>
          <Field label="Confirm password" required error={errors.confirmPassword}>
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(errors.confirmPassword)}
            />
          </Field>
        </FieldRow>
      )}

      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={mode === 'create' ? 'Add user' : 'Save'} />
    </form>
  );
}
