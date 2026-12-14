import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { ItemCategory, ItemDrying, ItemServicePrice, ItemSize, ItemStatus } from '../../types/item_interface';
import type { PricingUnit, Service } from '../../types/service_interface';
import { CheckChip, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import type { SectionFormProps } from '../../components/ui/Form';
import {
  DRYING_OPTIONS,
  ITEM_CATEGORY_OPTIONS,
  ITEM_SIZE_OPTIONS,
  PRICING_UNIT_OPTIONS,
  STATUS_OPTIONS,
  chargedInLoad,
  formatPrice,
  pricingUnitLabel,
  servicesClash,
  toPrice,
  unitHasNoPrice,
} from '../../functions/catalog_functions';

// ---------- Details: name, category, status, drying (also used to add an item) ----------

export interface ItemDetailsValues {
  name: string;
  reference?: string | null; // The laundry's own short code, for people to read
  category: ItemCategory;
  status: ItemStatus;
  drying: ItemDrying;
}

export function ItemDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<ItemDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError('Enter a name, e.g. Pillow Case');
      return;
    }
    await onSubmit({ ...values, name: values.name.trim(), reference: values.reference?.trim() || null });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={nameError}>
          <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(nameError)} />
        </Field>
        <Field label="Reference" hint="Optional: the laundry's own code, e.g. SK-D1">
          <Input value={values.reference ?? ''} onChange={(e) => setValues({ ...values, reference: e.target.value })} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Category">
          <Select
            options={ITEM_CATEGORY_OPTIONS}
            value={values.category}
            onChange={(e) => setValues({ ...values, category: e.target.value as ItemCategory })}
          />
        </Field>
        <Field label="Status" hint="Inactive items are kept but no longer offered">
          <Select options={STATUS_OPTIONS} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value as ItemStatus })} />
        </Field>
      </FieldRow>
      <Field label="Drying" hint="How it's usually dried">
        <Select options={DRYING_OPTIONS} value={values.drying} onChange={(e) => setValues({ ...values, drying: e.target.value as ItemDrying })} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Sizes: tick the sizes this item comes in ----------

export function ItemSizesForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<ItemSize[]>) {
  const [sizes, setSizes] = useState<ItemSize[]>(initial);

  const toggle = (size: ItemSize) =>
    setSizes((current) => (current.includes(size) ? current.filter((s) => s !== size) : [...current, size]));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // Keep the sizes in the standard order
    await onSubmit(ITEM_SIZE_OPTIONS.map((o) => o.value).filter((size) => sizes.includes(size)));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {ITEM_SIZE_OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-accent-500/50 bg-brand-800/50 px-2 py-2 text-sm text-accent-50"
          >
            <input type="checkbox" checked={sizes.includes(value)} onChange={() => toggle(value)} className="h-4 w-4 accent-accent-500" />
            {label}
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-300">Leave all unticked if the item has no sizes. Removing a size also removes its prices.</p>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

// ---------- Services for this item: how each is charged, its price, and which are usual ----------

interface PriceRow {
  serviceId: string;
  unit: PricingUnit;
  price: string; // For every size, unless a size has its own
  sizePrices: Partial<Record<ItemSize, string>>;
  usual: boolean;
}

interface ItemPricesFormProps extends SectionFormProps<ItemServicePrice[]> {
  services: Service[];
  sizes: ItemSize[];
}

// One list (Phase 8a): each row is a service, how it's charged (its unit), its price, and whether it's usual. Usual
// rows, top to bottom, are the item's default process.
export function ItemPricesForm({ initial, services, sizes, onSubmit, onCancel, submitting }: ItemPricesFormProps) {
  const [rows, setRows] = useState<PriceRow[]>(
    initial.map((entry) => ({
      serviceId: entry.serviceId,
      unit: entry.unit,
      price: entry.price === null || entry.price === undefined ? '' : String(entry.price),
      sizePrices: Object.fromEntries((entry.sizePrices ?? []).map((sp) => [sp.size, String(sp.price)])),
      usual: Boolean(entry.usual),
    })),
  );
  const [error, setError] = useState<string>();

  const serviceById = new Map(services.map((service) => [service.id, service]));

  const update = (index: number, changes: Partial<PriceRow>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  // Swap a row with the one above or below (the order is the order things happen)
  const move = (index: number, by: -1 | 1) =>
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  // Units the chosen service has prices for; all units if it has none
  const unitOptionsFor = (serviceId: string) => {
    const units = serviceById.get(serviceId)?.prices.map((p) => p.unit) ?? [];
    return units.length ? PRICING_UNIT_OPTIONS.filter((o) => units.includes(o.value)) : PRICING_UNIT_OPTIONS;
  };

  const chooseService = (index: number, serviceId: string) => {
    const preferred = unitOptionsFor(serviceId).find((o) => o.value === 'per_item') ?? unitOptionsFor(serviceId)[0];
    // A usual row changed to a service that can't go with the other usual ones isn't usual any more
    const clashes = rows.some((row, i) => i !== index && row.usual && servicesClash(serviceById.get(row.serviceId), serviceById.get(serviceId)));
    update(index, { serviceId, unit: preferred.value, ...(clashes ? { usual: false } : {}) });
  };

  // Ticking a row as usual unticks the same service's other row (a service is usual one way only), and any that can't go
  // with it: washed here or sent to a vendor, not both. Item sets fill in these usual services.
  const toggleUsual = (index: number) =>
    setRows((current) => {
      const ticking = !current[index].usual;
      return current.map((row, i) => {
        if (i === index) return { ...row, usual: ticking };
        const clashes = servicesClash(serviceById.get(row.serviceId), serviceById.get(current[index].serviceId));
        return ticking && (row.serviceId === current[index].serviceId || clashes) ? { ...row, usual: false } : row;
      });
    });

  // Active services, plus any inactive ones this item already uses
  const serviceOptions = services
    .filter((service) => service.status !== 'inactive' || rows.some((row) => row.serviceId === service.id))
    .map((service) => ({ value: service.id, label: service.status === 'inactive' ? `${service.name} (inactive)` : service.name }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (rows.some((row) => !row.serviceId)) {
      setError('Choose a service for every row, or remove the empty ones');
      return;
    }
    const keys = rows.map((row) => `${row.serviceId}|${row.unit}`);
    if (new Set(keys).size !== keys.length) {
      setError('Each service and unit can only appear once');
      return;
    }
    const usualIds = rows.filter((row) => row.usual).map((row) => row.serviceId);
    if (new Set(usualIds).size !== usualIds.length) {
      setError('A service can only be usual one way (per load or per item, not both)');
      return;
    }

    const result: ItemServicePrice[] = [];
    for (const row of rows) {
      const noPrice = unitHasNoPrice(row.unit);
      const price = noPrice ? null : toPrice(row.price);
      if (!noPrice && row.price.trim() && price === null) {
        setError('Prices must be numbers, 0 or more');
        return;
      }
      const sizePrices = [];
      for (const size of noPrice ? [] : sizes) {
        const text = row.sizePrices[size]?.trim();
        if (!text) continue;
        const sizePrice = toPrice(text);
        if (sizePrice === null) {
          setError('Prices must be numbers, 0 or more');
          return;
        }
        sizePrices.push({ size, price: sizePrice });
      }
      result.push({ serviceId: row.serviceId, unit: row.unit, price, sizePrices, usual: row.usual });
    }
    setError(undefined);
    await onSubmit(result);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-xs text-muted-300">
        In the order they happen. <span className="font-bold">Usual</span> services are filled in when the item is added to a batch: charged in the load
        (per load / kg) on the batch, per item on the item line.
      </p>
      {rows.length === 0 && <p className="text-sm text-muted-300">No services yet.</p>}
      {rows.map((row, index) => {
        const service = serviceById.get(row.serviceId);
        const fallback = service?.prices.find((p) => p.unit === row.unit)?.price ?? undefined;
        const fallbackText = fallback !== undefined ? `Default ${formatPrice(fallback, 'fixed')}` : 'no default set';
        const noPrice = unitHasNoPrice(row.unit);
        return (
          <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
            <div className="flex items-end gap-1">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <Field label="Service">
                  <Select placeholder="Choose…" options={serviceOptions} value={row.serviceId} onChange={(e) => chooseService(index, e.target.value)} />
                </Field>
                <Field label="Charged">
                  <Select
                    options={unitOptionsFor(row.serviceId).map((o) => ({ value: o.value, label: chargedInLoad(o.value) ? `In the load (${o.label.toLowerCase()})` : o.label }))}
                    value={row.unit}
                    onChange={(e) => update(index, { unit: e.target.value as PricingUnit })}
                    disabled={!row.serviceId}
                  />
                </Field>
              </div>
              <IconButton icon={ArrowUp} label="Move up" onClick={() => move(index, -1)} disabled={index === 0} />
              <IconButton icon={ArrowDown} label="Move down" onClick={() => move(index, 1)} disabled={index === rows.length - 1} />
              <IconButton icon={Trash2} label="Remove service" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
            </div>

            {row.serviceId && (
              <CheckChip checked={row.usual} onChange={() => toggleUsual(index)}>
                Usual
              </CheckChip>
            )}

            {!noPrice && row.serviceId && (
              <>
                <Field label={sizes.length ? 'Price for all sizes (€)' : 'Price (€)'} hint={`Leave blank to use the service default (${fallbackText})`}>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder={fallback !== undefined ? String(fallback) : '0.00'}
                    value={row.price}
                    onChange={(e) => update(index, { price: e.target.value })}
                  />
                </Field>
                {sizes.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {sizes.map((size) => (
                      <Field key={size} label={ITEM_SIZE_OPTIONS.find((o) => o.value === size)?.label ?? size}>
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={row.price || (fallback !== undefined ? String(fallback) : '')}
                          value={row.sizePrices[size] ?? ''}
                          onChange={(e) => update(index, { sizePrices: { ...row.sizePrices, [size]: e.target.value } })}
                        />
                      </Field>
                    ))}
                  </div>
                )}
              </>
            )}
            {noPrice && row.serviceId && <p className="text-xs text-muted-300">{pricingUnitLabel(row.unit)}: no price needed.</p>}
          </div>
        );
      })}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, { serviceId: '', unit: 'per_item', price: '', sizePrices: {}, usual: true }])}>
        Add service
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
