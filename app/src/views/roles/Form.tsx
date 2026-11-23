import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Role, RoleBase } from '../../types/role_interface';
import type { BadgeTone } from '../../components/ui/Badge';
import { Badge } from '../../components/ui/Badge';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { ROLE_BASE_OPTIONS, ROLE_TONE_OPTIONS } from '../../functions/role_functions';

// An added role (also used to add one). Built-in roles have no form: they can't be edited.
export type RoleValues = Pick<Role, 'name' | 'description' | 'tone' | 'basedOn'>;

export function RoleForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<RoleValues>) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [tone, setTone] = useState<BadgeTone>(initial.tone);
  const [basedOn, setBasedOn] = useState<RoleBase>(initial.basedOn);
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = name.trim() ? undefined : 'Enter a name, e.g. Supervisor';
    setError(found);
    if (found) return;
    await onSubmit({ name: name.trim(), description: description.trim(), tone, basedOn });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(error)} placeholder="e.g. Supervisor" />
        </Field>
        <Field label="Colour">
          <Select options={ROLE_TONE_OPTIONS} value={tone} onChange={(e) => setTone(e.target.value as BadgeTone)} />
        </Field>
      </FieldRow>
      <p className="flex items-center gap-2 text-xs text-accent-400">
        Shown as <Badge tone={tone}>{name.trim() || 'Role'}</Badge>
      </p>
      <Field label="Description" hint="What the role is for">
        <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field label="Based on" hint="Its permissions start from this built-in role (editable permissions come later)">
        <Select options={ROLE_BASE_OPTIONS} value={basedOn} onChange={(e) => setBasedOn(e.target.value as RoleBase)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
