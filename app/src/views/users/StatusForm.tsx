import { useState } from 'react';
import type { FormEvent } from 'react';
import type { UserStatus } from '../../types/user_interface';
import { Field, FormActions, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { USER_STATUS_OPTIONS } from '../../functions/user_functions';

// The Account section's form on a user page: Active or Disabled
export default function StatusForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<{ status: UserStatus }>) {
  const [status, setStatus] = useState<UserStatus>(initial.status);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit({ status });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Status" hint="Disabled doesn’t stop them signing in yet: that comes with roles and permissions">
        <Select options={USER_STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as UserStatus)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
