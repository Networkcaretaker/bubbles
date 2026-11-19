import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { VendorPrice } from '../../types/vendor_interface';
import type { PricingUnit, Service } from '../../types/service_interface';
import { FormActions, Input, Select } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { PRICING_UNIT_OPTIONS, serviceProvider, toPrice } from '../../functions/catalog_functions';

interface PriceRow {
  serviceId: string;
  unit: PricingUnit;
  cost: string;
}

// What the vendor charges us: service + unit + cost. Outsourced services are listed first.
export function VendorPricesForm({ initial, onSubmit, onCancel, submitting, services }: SectionFormProps<VendorPrice[]> & { services: Service[] }) {
  const [rows, setRows] = useState<PriceRow[]>(initial.map((price) => ({ serviceId: price.serviceId, unit: price.unit, cost: String(price.cost) })));
  const [error, setError] = useState<string>();

  const choosable = services
    .filter((service) => service.status !== 'inactive' || rows.some((row) => row.serviceId === service.id))
    .sort((a, b) => Number(serviceProvider(b) === 'outsourced') - Number(serviceProvider(a) === 'outsourced') || a.name.localeCompare(b.name));
  const unitOptions = PRICING_UNIT_OPTIONS.filter((option) => option.value !== 'per_quote' && option.value !== 'free');

  const update = (index: number, changes: Partial<PriceRow>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const prices: VendorPrice[] = [];
    for (const row of rows) {
      const name = services.find((service) => service.id === row.serviceId)?.name ?? 'a service';
      if (!row.serviceId) return setError('Choose a service on every row, or remove the row');
      const cost = toPrice(row.cost);
      if (cost === null) return setError(`Enter what ${name} costs, in €`);
      prices.push({ serviceId: row.serviceId, unit: row.unit, cost });
    }
    const keys = prices.map((price) => `${price.serviceId}|${price.unit}`);
    if (new Set(keys).size !== keys.length) return setError('Each service and unit only once');
    setError(undefined);
    await onSubmit(prices);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2">
      {rows.length === 0 && <p className="text-sm text-muted-300">No prices yet.</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Select
            className="min-w-0 basis-full sm:basis-0 sm:flex-[2]"
            placeholder="Choose a service…"
            options={choosable.map((service) => ({ value: service.id, label: serviceProvider(service) === 'outsourced' ? service.name : `${service.name} (in-house)` }))}
            value={row.serviceId}
            onChange={(e) => update(index, { serviceId: e.target.value })}
            aria-label="Service"
          />
          <Select className="min-w-0 flex-1 sm:!w-32 sm:flex-none" options={unitOptions} value={row.unit} onChange={(e) => update(index, { unit: e.target.value as PricingUnit })} aria-label="Unit" />
          <Input className="min-w-0 flex-1 sm:!w-24 sm:flex-none" inputMode="decimal" placeholder="€" value={row.cost} onChange={(e) => update(index, { cost: e.target.value })} aria-label="Cost" />
          <IconButton icon={Trash2} label="Remove price" onClick={() => setRows(rows.filter((_, i) => i !== index))} />
        </div>
      ))}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows([...rows, { serviceId: '', unit: 'per_item', cost: '' }])}>
        Add price
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
