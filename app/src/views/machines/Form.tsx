import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Equipment } from '../../types/equipment_interface';
import type { Machine, MachineStatus } from '../../types/machine_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { equipmentTypeLabel } from '../../functions/equipment_functions';
import { MACHINE_STATUS_OPTIONS } from '../../functions/machine_functions';

export type MachineDetailsValues = Pick<Machine, 'name' | 'equipmentId' | 'status'>;

// A machine's name (its own, e.g. "Washer 3"), its equipment (type, programs… from Setup → Equipment) and status
export function MachineDetailsForm({ initial, equipment, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<MachineDetailsValues> & { equipment: Equipment[] }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; equipment?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = {
      name: values.name.trim() ? undefined : 'Enter a name, e.g. Washer 3',
      equipment: values.equipmentId ? undefined : 'Choose its equipment',
    };
    setErrors(found);
    if (found.name || found.equipment) return;
    await onSubmit({ ...values, name: values.name.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={errors.name}>
          <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(errors.name)} placeholder="e.g. Washer 3" />
        </Field>
        <Field label="Status">
          <Select options={MACHINE_STATUS_OPTIONS} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value as MachineStatus })} />
        </Field>
      </FieldRow>
      <Field label="Equipment" required error={errors.equipment} hint="Its type, capacity and programs come from this (Setup → Equipment)">
        <Select
          placeholder="Choose…"
          options={[...equipment].sort((a, b) => a.name.localeCompare(b.name)).map((entry) => ({ value: entry.id, label: `${entry.name} (${equipmentTypeLabel(entry.type)})` }))}
          value={values.equipmentId}
          onChange={(e) => setValues({ ...values, equipmentId: e.target.value })}
          aria-invalid={Boolean(errors.equipment)}
        />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
