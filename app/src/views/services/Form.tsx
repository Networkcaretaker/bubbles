import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { PricingUnit, ServiceCategory, ServicePrice, ServiceProvider, ServiceStatus } from '../../types/service_interface';
import type { Vendor } from '../../types/vendor_interface';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import type { SectionFormProps } from '../../components/ui/Form';
import {
  PRICING_UNIT_OPTIONS,
  PROVIDER_OPTIONS,
  SERVICE_CATEGORY_OPTIONS,
  STATUS_OPTIONS,
  toPrice,
  unitHasNoPrice,
} from '../../functions/catalog_functions';
import { numberToText, toPositiveWholeNumber } from '../../functions/shared_functions';

// ---------- Details: name, category, status, description (also used to add a service) ----------

export interface ServiceDetailsValues {
  name: string;
  category: ServiceCategory;
  status: ServiceStatus;
  description: string;
}

export function ServiceDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<ServiceDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError('Enter a name, e.g. Wash & Dry');
      return;
    }
    await onSubmit({ ...values, name: values.name.trim(), description: values.description.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={nameError}>
        <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(nameError)} />
      </Field>
      <FieldRow>
        <Field label="Category">
          <Select
            options={SERVICE_CATEGORY_OPTIONS}
            value={values.category}
            onChange={(e) => setValues({ ...values, category: e.target.value as ServiceCategory })}
          />
        </Field>
        <Field label="Status" hint="Inactive services are kept but no longer offered">
          <Select
            options={STATUS_OPTIONS}
            value={values.status}
            onChange={(e) => setValues({ ...values, status: e.target.value as ServiceStatus })}
          />
        </Field>
      </FieldRow>
      <Field label="Description">
        <Textarea value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Prices: a list of unit + price ----------

interface PriceRow {
  unit: PricingUnit;
  price: string; // Text while typing, turned into a number on save
}

export function ServicePricesForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<ServicePrice[]>) {
  const [rows, setRows] = useState<PriceRow[]>(initial.map((p) => ({ unit: p.unit, price: p.price === null || p.price === undefined ? '' : String(p.price) })));
  const [error, setError] = useState<string>();

  const update = (index: number, changes: Partial<PriceRow>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const usedUnits = rows.map((row) => row.unit);

  const addRow = () => {
    const unit = PRICING_UNIT_OPTIONS.find((option) => !usedUnits.includes(option.value))?.value;
    if (unit) setRows((current) => [...current, { unit, price: '' }]);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (new Set(usedUnits).size !== usedUnits.length) {
      setError('Each unit can only have one price');
      return;
    }
    const prices: ServicePrice[] = [];
    for (const row of rows) {
      // Blank = not set yet (flagged in price previews); 0 = €0 (Phase 8c)
      const blank = !row.price.trim();
      const price = unitHasNoPrice(row.unit) ? 0 : blank ? null : toPrice(row.price);
      if (!unitHasNoPrice(row.unit) && !blank && price === null) {
        setError('Prices must be numbers, 0 or more (or leave blank if not set yet)');
        return;
      }
      prices.push({ unit: row.unit, price });
    }
    setError(undefined);
    await onSubmit(prices);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No prices yet.</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex items-end gap-2">
          <Field label="Unit" className="flex-1">
            <Select options={PRICING_UNIT_OPTIONS} value={row.unit} onChange={(e) => update(index, { unit: e.target.value as PricingUnit })} />
          </Field>
          <Field label="Price (€)" className="w-28">
            <Input
              type="text"
              inputMode="decimal"
              placeholder={unitHasNoPrice(row.unit) ? '—' : 'Not set'}
              value={unitHasNoPrice(row.unit) ? '' : row.price}
              onChange={(e) => update(index, { price: e.target.value })}
              disabled={unitHasNoPrice(row.unit)}
            />
          </Field>
          <IconButton icon={Trash2} label="Remove price" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
        </div>
      ))}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={addRow} disabled={usedUnits.length >= PRICING_UNIT_OPTIONS.length}>
        Add price
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Done by: in-house or outsourced, with a default vendor ----------

export interface ServiceProviderValues {
  provider: ServiceProvider;
  defaultVendorId: string | null;
  vendorTurnaroundDays: number | null; // Days the default vendor usually takes (James, 2026-12-07)
}

interface ServiceProviderFormProps extends SectionFormProps<ServiceProviderValues> {
  vendors: Vendor[];
}

export function ServiceProviderForm({ initial, vendors, onSubmit, onCancel, submitting }: ServiceProviderFormProps) {
  const [provider, setProvider] = useState<ServiceProvider>(initial.provider);
  const [vendorId, setVendorId] = useState(initial.defaultVendorId ?? '');
  const [days, setDays] = useState(numberToText(initial.vendorTurnaroundDays));
  const [daysError, setDaysError] = useState<string>();

  // Active vendors, plus the current one if it has been set to inactive
  const vendorOptions = vendors
    .filter((vendor) => vendor.status === 'active' || vendor.id === initial.defaultVendorId)
    .map((vendor) => ({ value: vendor.id, label: vendor.status === 'active' ? vendor.name : `${vendor.name} (inactive)` }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const outsourced = provider === 'outsourced';
    const parsed = toPositiveWholeNumber(days);
    if (outsourced && days.trim() && parsed === null) {
      setDaysError('Enter a number of days above 0, or leave it empty');
      return;
    }
    setDaysError(undefined);
    // In-house services never keep a vendor or turnaround
    await onSubmit({ provider, defaultVendorId: outsourced && vendorId ? vendorId : null, vendorTurnaroundDays: outsourced ? parsed : null });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Done by">
          <Select options={PROVIDER_OPTIONS} value={provider} onChange={(e) => setProvider(e.target.value as ServiceProvider)} />
        </Field>
        {provider === 'outsourced' && (
          <Field label="Default vendor" hint={vendorOptions.length ? 'Can be changed on each job' : 'Add vendors under Setup → Vendors first'}>
            <Select placeholder="None yet" options={vendorOptions} value={vendorId} onChange={(e) => setVendorId(e.target.value)} />
          </Field>
        )}
      </FieldRow>
      {provider === 'outsourced' && (
        <FieldRow>
          <Field label="Turnaround (days)" error={daysError} hint="How long the vendor usually takes for this service. Empty: the vendor's usual turnaround">
            <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} aria-invalid={Boolean(daysError)} />
          </Field>
        </FieldRow>
      )}
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
