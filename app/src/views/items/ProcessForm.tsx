import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { ItemDrying } from '../../types/item_interface';
import type { Service } from '../../types/service_interface';
import { Field, FormActions, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { DRYING_OPTIONS } from '../../functions/catalog_functions';

export interface ItemProcessValues {
  defaultServiceIds: string[];
  drying: ItemDrying;
}

interface ItemProcessFormProps {
  initial: ItemProcessValues;
  services: Service[];
  onSubmit: (values: ItemProcessValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Default process: the services an item usually gets, in order, plus how it's dried
export function ItemProcessForm({ initial, services, onSubmit, onCancel, submitting }: ItemProcessFormProps) {
  const [rows, setRows] = useState<string[]>(initial.defaultServiceIds);
  const [drying, setDrying] = useState<ItemDrying>(initial.drying);
  const [error, setError] = useState<string>();

  // Active services, plus any inactive one already in the process so it still shows
  const options = services
    .filter((service) => service.status === 'active' || initial.defaultServiceIds.includes(service.id))
    .map((service) => ({ value: service.id, label: service.status === 'active' ? service.name : `${service.name} (inactive)` }));

  const update = (index: number, serviceId: string) => setRows((current) => current.map((row, i) => (i === index ? serviceId : row)));

  // Swap a step with the one above or below
  const move = (index: number, by: -1 | 1) =>
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (rows.some((row) => !row)) {
      setError('Choose a service on every step, or remove the step');
      return;
    }
    if (new Set(rows).size !== rows.length) {
      setError('Each service can only be in the process once');
      return;
    }
    setError(undefined);
    await onSubmit({ defaultServiceIds: rows, drying });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-xs font-medium text-accent-400">Services, in the order they happen</p>
      {rows.length === 0 && <p className="text-sm text-muted-300">No services yet.</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-1">
          <span className="w-5 shrink-0 text-right text-sm font-bold text-accent-300">{index + 1}.</span>
          <Select className="flex-1" placeholder="Choose…" options={options} value={row} onChange={(e) => update(index, e.target.value)} aria-label={`Step ${index + 1}`} />
          <IconButton icon={ArrowUp} label="Move up" onClick={() => move(index, -1)} disabled={index === 0} />
          <IconButton icon={ArrowDown} label="Move down" onClick={() => move(index, 1)} disabled={index === rows.length - 1} />
          <IconButton icon={Trash2} label="Remove step" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
        </div>
      ))}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, ''])}>
        Add service
      </Button>
      <Field label="Drying">
        <Select options={DRYING_OPTIONS} value={drying} onChange={(e) => setDrying(e.target.value as ItemDrying)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
