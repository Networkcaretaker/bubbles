import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pin, Plus, Trash2 } from 'lucide-react';
import type { EquipmentProgram, EquipmentStatus, EquipmentType, HeatLevel } from '../../types/equipment_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import {
  EQUIPMENT_STATUS_OPTIONS,
  EQUIPMENT_TYPE_OPTIONS,
  HEAT_LEVEL_OPTIONS,
  MAX_PINNED_PROGRAMS,
  typeHasCapacity,
  typeHasHeatLevel,
  typeHasSpin,
} from '../../functions/equipment_functions';
import { numberToText, toPositiveNumber, toPositiveWholeNumber } from '../../functions/shared_functions';
import type { SectionFormProps } from '../../components/ui/Form';

// ---------- Details: name, type, status, make, model, capacity (also used to add equipment) ----------

export interface EquipmentDetailsValues {
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  make: string;
  model: string;
  capacityLoads: number | null;
  capacityKg: number | null;
}


export function EquipmentDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<EquipmentDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [loads, setLoads] = useState(numberToText(initial.capacityLoads));
  const [kg, setKg] = useState(numberToText(initial.capacityKg));
  const [errors, setErrors] = useState<{ name?: string; loads?: string; kg?: string }>({});

  const showCapacity = typeHasCapacity(values.type);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const capacityLoads = showCapacity ? toPositiveNumber(loads) : null;
    const capacityKg = showCapacity ? toPositiveNumber(kg) : null;
    const invalid = 'Enter a number above 0, or leave it empty';
    const next: typeof errors = {};
    if (!values.name.trim()) next.name = 'Enter a name or number, e.g. Washer 3';
    if (showCapacity && loads.trim() && capacityLoads === null) next.loads = invalid;
    if (showCapacity && kg.trim() && capacityKg === null) next.kg = invalid;
    setErrors(next);
    if (Object.keys(next).length) return;
    await onSubmit({
      ...values,
      name: values.name.trim(),
      make: values.make.trim(),
      model: values.model.trim(),
      capacityLoads,
      capacityKg,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name or number" required error={errors.name}>
        <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(errors.name)} />
      </Field>
      <FieldRow>
        <Field label="Type">
          <Select
            options={EQUIPMENT_TYPE_OPTIONS}
            value={values.type}
            onChange={(e) => setValues({ ...values, type: e.target.value as EquipmentType })}
          />
        </Field>
        <Field label="Status" hint="'In use' will show automatically once process steps are recorded">
          <Select
            options={EQUIPMENT_STATUS_OPTIONS}
            value={values.status}
            onChange={(e) => setValues({ ...values, status: e.target.value as EquipmentStatus })}
          />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Make">
          <Input value={values.make} onChange={(e) => setValues({ ...values, make: e.target.value })} />
        </Field>
        <Field label="Model">
          <Input value={values.model} onChange={(e) => setValues({ ...values, model: e.target.value })} />
        </Field>
      </FieldRow>
      {/* Irons don't take loads */}
      {showCapacity && (
        <FieldRow>
          <Field label="Capacity (loads)" error={errors.loads}>
            <Input inputMode="decimal" value={loads} onChange={(e) => setLoads(e.target.value)} aria-invalid={Boolean(errors.loads)} />
          </Field>
          <Field label="Capacity (kg)" error={errors.kg}>
            <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} aria-invalid={Boolean(errors.kg)} />
          </Field>
        </FieldRow>
      )}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Programs: name, the machine's cycle name, pinned, approx minutes, temperature or heat level, spin (washers) ----------

// How the heat is set: '' = not set, 'celsius' = a temperature in °C, or a heat level
type HeatChoice = '' | 'celsius' | HeatLevel;

interface ProgramRow {
  name: string;
  cycle: string;
  pinned: boolean;
  minutes: string; // Text while typing, turned into numbers on save
  heat: HeatChoice;
  temperature: string;
  spin: string;
}

const HEAT_CHOICE_OPTIONS: { value: HeatChoice; label: string }[] = [{ value: 'celsius', label: '°C' }, ...HEAT_LEVEL_OPTIONS];

const toRow = (program: EquipmentProgram): ProgramRow => ({
  name: program.name,
  cycle: program.cycle ?? '',
  pinned: Boolean(program.pinned),
  minutes: numberToText(program.minutes),
  heat: program.heatLevel ?? (program.temperature ? 'celsius' : ''),
  temperature: numberToText(program.temperature),
  spin: numberToText(program.spin),
});

const EMPTY_ROW: ProgramRow = { name: '', cycle: '', pinned: false, minutes: '', heat: '', temperature: '', spin: '' };

export function EquipmentProgramsForm({ initial, onSubmit, onCancel, submitting, type }: SectionFormProps<EquipmentProgram[]> & { type: EquipmentType }) {
  const [rows, setRows] = useState<ProgramRow[]>(initial.map(toRow));
  const [error, setError] = useState<string>();
  const hasSpin = typeHasSpin(type);
  const hasHeatLevel = typeHasHeatLevel(type);
  const pinnedCount = rows.filter((row) => row.pinned).length;

  const update = (index: number, changes: Partial<ProgramRow>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const programs: EquipmentProgram[] = [];
    for (const row of rows) {
      const name = row.name.trim();
      if (!name) {
        setError('Give every program a name, or remove the row');
        return;
      }
      const minutes = toPositiveWholeNumber(row.minutes);
      if (row.minutes.trim() && minutes === null) {
        setError(`Minutes for ${name} must be a number above 0, or empty`);
        return;
      }
      // Washers are always in °C; the others use °C or a heat level
      const inCelsius = !hasHeatLevel || row.heat === 'celsius';
      const temperature = inCelsius ? toPositiveWholeNumber(row.temperature) : null;
      if (inCelsius && row.temperature.trim() && (temperature === null || temperature > 250)) {
        setError(`Temperature for ${name} must be a number of °C, or empty`);
        return;
      }
      const spin = hasSpin ? toPositiveWholeNumber(row.spin) : null;
      if (hasSpin && row.spin.trim() && spin === null) {
        setError(`Spin for ${name} must be a number of rpm, or empty`);
        return;
      }
      const heatLevel = hasHeatLevel && row.heat !== '' && row.heat !== 'celsius' ? row.heat : null;
      const cycle = row.cycle.trim();
      programs.push({ name, cycle, pinned: row.pinned, minutes, temperature, heatLevel, spin });
    }
    const names = programs.map((p) => p.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      setError('Each program name can only be used once');
      return;
    }
    if (programs.filter((p) => p.pinned).length > MAX_PINNED_PROGRAMS) {
      setError(`Up to ${MAX_PINNED_PROGRAMS} programs can be pinned`);
      return;
    }
    setError(undefined);
    await onSubmit(programs);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-300">No programs yet.</p>
      ) : (
        <p className="text-xs text-muted-300">{`Pin up to ${MAX_PINNED_PROGRAMS} programs to show them first (${pinnedCount} pinned). Cycle is the name on the machine itself, if the program has our own name.`}</p>
      )}
      {rows.map((row, index) => {
        const showCelsius = !hasHeatLevel || row.heat === 'celsius';
        return (
          <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
            <div className="flex items-end gap-2">
              <Field label="Program" className="flex-1">
                <Input placeholder="e.g. Quick Bedding" value={row.name} onChange={(e) => update(index, { name: e.target.value })} />
              </Field>
              <Field label="Cycle on the machine" className="flex-1">
                <Input placeholder="Same as program" value={row.cycle} onChange={(e) => update(index, { cycle: e.target.value })} />
              </Field>
              <IconButton
                icon={Pin}
                label={row.pinned ? 'Unpin program' : pinnedCount >= MAX_PINNED_PROGRAMS ? `Up to ${MAX_PINNED_PROGRAMS} can be pinned` : 'Pin program'}
                active={row.pinned}
                disabled={!row.pinned && pinnedCount >= MAX_PINNED_PROGRAMS}
                onClick={() => update(index, { pinned: !row.pinned })}
              />
              <IconButton icon={Trash2} label="Remove program" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Minutes">
                <Input inputMode="numeric" placeholder="—" value={row.minutes} onChange={(e) => update(index, { minutes: e.target.value })} />
              </Field>
              {hasHeatLevel && (
                <Field label="Heat">
                  <Select
                    placeholder="Not set"
                    options={HEAT_CHOICE_OPTIONS}
                    value={row.heat}
                    onChange={(e) => update(index, { heat: e.target.value as HeatChoice })}
                  />
                </Field>
              )}
              {showCelsius && (
                <Field label="°C">
                  <Input inputMode="numeric" placeholder="—" value={row.temperature} onChange={(e) => update(index, { temperature: e.target.value })} />
                </Field>
              )}
              {hasSpin && (
                <Field label="Spin (rpm)">
                  <Input inputMode="numeric" placeholder="—" value={row.spin} onChange={(e) => update(index, { spin: e.target.value })} />
                </Field>
              )}
            </div>
          </div>
        );
      })}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, EMPTY_ROW])}>
        Add program
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
