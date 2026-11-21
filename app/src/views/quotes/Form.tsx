import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { QuotePrice } from '../../types/quote_interface';
import type { CatalogItem, ItemSize } from '../../types/item_interface';
import type { PricingUnit, Service } from '../../types/service_interface';
import { Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { PRICING_UNIT_OPTIONS, chargedInLoad, formatEuro, itemPrice, itemSizeLabel, toPrice, unitHasNoPrice } from '../../functions/catalog_functions';
import { quotePriceKey } from '../../functions/quote_functions';
import { workOrderNumber } from '../../functions/work_order_functions';
import { toWholeNumber } from '../../functions/shared_functions';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import type { QuoteValues } from '../../services/quote_service';

// ---------- Details: who it's for, expiry, discount, fixed price, notes ----------

export type QuoteDetailsValues = Omit<QuoteValues, 'prices'>;

const NEXT = 'next';

interface DetailsFormProps {
  initial: QuoteDetailsValues;
  onSubmit: (values: QuoteDetailsValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  submitLabel?: string;
  lockClient?: boolean; // Editing: the client can't change (its prices and links were made for it)
}

export function QuoteDetailsForm({ initial, onSubmit, onCancel, submitting, submitLabel = 'Save', lockClient }: DetailsFormProps) {
  const [name, setName] = useState(initial.name);
  const [clientId, setClientId] = useState(initial.clientId);
  const [clientJobId, setClientJobId] = useState(initial.clientJobId ?? '');
  // '' = all its work orders, 'next' = one-off for the next work order started from it, else that work order
  const [workOrderId, setWorkOrderId] = useState(initial.workOrderId ?? (initial.oneOff ? NEXT : ''));
  const [validUntil, setValidUntil] = useState(initial.validUntil ?? '');
  const [discount, setDiscount] = useState(initial.discountPercent === null ? '' : String(initial.discountPercent));
  const [fixedPrice, setFixedPrice] = useState(initial.fixedPrice === null ? '' : String(initial.fixedPrice));
  const [notes, setNotes] = useState(initial.notes);
  const [error, setError] = useState<string>();

  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useForClient(clientId || undefined);
  const { data: orders = [] } = workOrderHooks.useForClientJob(clientJobId || undefined);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the quote a name, e.g. Villa Sol rates 2027');
    if (!clientId) return setError('Choose the client');
    const discountValue = discount.trim() ? toPrice(discount) : null;
    if (discount.trim() && (discountValue === null || discountValue <= 0 || discountValue >= 100)) return setError('The discount must be between 0 and 100%');
    const fixed = workOrderId && clientJobId && fixedPrice.trim() ? toPrice(fixedPrice) : null;
    if (workOrderId && fixedPrice.trim() && fixed === null) return setError('The fixed price must be a number, 0 or more');
    setError(undefined);
    await onSubmit({
      name: name.trim(),
      clientId,
      clientJobId: clientJobId || null,
      workOrderId: clientJobId && workOrderId && workOrderId !== NEXT ? workOrderId : null,
      oneOff: Boolean(clientJobId && workOrderId),
      validUntil: validUntil || null,
      discountPercent: discountValue,
      fixedPrice: fixed,
      notes,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={error}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Villa Sol rates 2027" aria-invalid={Boolean(error)} />
      </Field>
      <Field label="Client" required hint={lockClient ? "A quote stays with its client. Make a new quote for another client." : undefined}>
        <Select
          placeholder="Choose a client…"
          options={clients.map((client) => ({ value: client.id, label: client.name }))}
          value={clientId}
          onChange={(e) => {
            setClientId(e.target.value);
            setClientJobId('');
            setWorkOrderId('');
          }}
          disabled={lockClient}
        />
      </Field>
      <FieldRow>
        <Field label="Client Job" hint="Leave on All jobs for the client's standard prices">
          <Select
            placeholder="All jobs"
            options={jobs.map((job) => ({ value: job.id, label: job.name }))}
            value={clientJobId}
            onChange={(e) => {
              setClientJobId(e.target.value);
              setWorkOrderId('');
            }}
            disabled={!clientId}
          />
        </Field>
        <Field label="Work order" hint={workOrderId === NEXT ? 'Linked to the work order started from this quote' : 'Only for a one-off quote'}>
          <Select
            placeholder="All work orders"
            options={[{ value: NEXT, label: 'Next work order (one-off)' }, ...orders.map((order) => ({ value: order.id, label: `${workOrderNumber(order)} · due ${order.dueDate}` }))]}
            value={workOrderId}
            onChange={(e) => setWorkOrderId(e.target.value)}
            disabled={!clientJobId}
          />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Valid until" hint="Last day it applies; leave empty for no expiry">
          <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </Field>
        <Field label="Discount (%)" hint="Off the catalogue for anything not priced below">
          <Input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="e.g. 10" />
        </Field>
      </FieldRow>
      {workOrderId && clientJobId && (
        <Field label="Fixed price for the whole order (€, without IVA)" hint="Optional. Replaces the calculated charges with one line: As quoted">
          <Input inputMode="decimal" value={fixedPrice} onChange={(e) => setFixedPrice(e.target.value)} />
        </Field>
      )}
      <Field label="Notes" hint="Terms or anything else agreed">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Specific prices ----------

interface PriceRow {
  serviceId: string;
  itemId: string; // '' = any item
  size: string; // '' = any size
  unit: PricingUnit;
  price: string;
  expected: string; // Expected quantity (item prices only), '' = not given
}

// The catalogue price for a row, to compare with (null = none)
function cataloguePrice(row: PriceRow, items: Map<string, CatalogItem>, services: Map<string, Service>): number | null {
  const service = services.get(row.serviceId);
  if (!row.itemId) return service?.prices.find((entry) => entry.unit === row.unit)?.price ?? null;
  const entry = items.get(row.itemId)?.prices?.find((price) => price.serviceId === row.serviceId && price.unit === row.unit);
  if (!entry) return service?.prices.find((price) => price.unit === row.unit)?.price ?? null;
  return itemPrice(entry, service, (row.size || undefined) as ItemSize | undefined).price;
}

interface PricesFormProps {
  initial: QuotePrice[];
  items: CatalogItem[];
  services: Service[];
  onSubmit: (prices: QuotePrice[]) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Specific prices: an item + service (any size, or one size), or a service alone (e.g. per load). The catalogue price
// is shown next to each for comparison.
export function QuotePricesForm({ initial, items, services, onSubmit, onCancel, submitting }: PricesFormProps) {
  const [rows, setRows] = useState<PriceRow[]>(
    initial.map((price) => ({ serviceId: price.serviceId, itemId: price.itemId ?? '', size: price.size ?? '', unit: price.unit, price: String(price.price), expected: price.expectedQuantity ? String(price.expectedQuantity) : '' })),
  );
  const [error, setError] = useState<string>();
  const itemById = new Map(items.map((item) => [item.id, item]));
  const serviceById = new Map(services.map((service) => [service.id, service]));

  const update = (index: number, changes: Partial<PriceRow>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  // The units a row can use: the item's units for the service, else the service's; never free / on quote
  const unitsFor = (row: PriceRow): PricingUnit[] => {
    const fromItem = row.itemId ? (itemById.get(row.itemId)?.prices ?? []).filter((p) => p.serviceId === row.serviceId).map((p) => p.unit) : [];
    const fromService = serviceById.get(row.serviceId)?.prices.map((p) => p.unit) ?? [];
    const units = (fromItem.length ? fromItem : fromService).filter((unit) => !unitHasNoPrice(unit));
    return units.length ? [...new Set(units)] : ['per_item'];
  };

  // Services: active ones; for a chosen item, the ones it lists first
  const serviceOptions = services.filter((service) => service.status !== 'inactive').map((service) => ({ value: service.id, label: service.name }));
  const itemOptions = (row: PriceRow) =>
    items
      .filter((item) => item.status !== 'inactive' || item.id === row.itemId)
      .filter((item) => !row.serviceId || (item.prices ?? []).some((price) => price.serviceId === row.serviceId) || item.id === row.itemId)
      .map((item) => ({ value: item.id, label: item.name }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const prices: QuotePrice[] = [];
    for (const row of rows) {
      if (!row.serviceId) return setError('Choose a service for every row, or remove it');
      const price = toPrice(row.price);
      if (price === null) return setError('Enter every price (0 or more)');
      const expected = row.itemId && row.expected.trim() ? toWholeNumber(row.expected) : null;
      if (row.itemId && row.expected.trim() && !expected) return setError('An expected quantity must be a whole number above 0');
      prices.push({ serviceId: row.serviceId, itemId: row.itemId || null, size: row.itemId && row.size ? (row.size as ItemSize) : null, unit: row.unit, price, expectedQuantity: expected });
    }
    if (new Set(prices.map(quotePriceKey)).size !== prices.length) return setError('The same service, item, size and unit is priced twice');
    setError(undefined);
    await onSubmit(prices);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {rows.length === 0 && <p className="text-sm text-muted-300">No specific prices: the discount (if any) applies to everything.</p>}
      {rows.map((row, index) => {
        const sizes = row.itemId ? (itemById.get(row.itemId)?.sizes ?? []) : [];
        const catalogue = row.serviceId ? cataloguePrice(row, itemById, serviceById) : null;
        const unitOptions = PRICING_UNIT_OPTIONS.filter((option) => unitsFor(row).includes(option.value));
        return (
          <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
            <div className="flex items-end gap-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <Field label="Service">
                  <Select
                    placeholder="Choose…"
                    options={serviceOptions}
                    value={row.serviceId}
                    onChange={(e) => {
                      const next = { ...row, serviceId: e.target.value };
                      update(index, { serviceId: e.target.value, unit: unitsFor(next)[0] });
                    }}
                  />
                </Field>
                <Field label="Item">
                  <Select
                    placeholder="Any item"
                    options={itemOptions(row)}
                    value={row.itemId}
                    onChange={(e) => {
                      const next = { ...row, itemId: e.target.value, size: '' };
                      update(index, { itemId: e.target.value, size: '', unit: unitsFor(next).includes(row.unit) ? row.unit : unitsFor(next)[0] });
                    }}
                    disabled={!row.serviceId}
                  />
                </Field>
              </div>
              <IconButton icon={Trash2} label="Remove price" onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Field label="Size">
                <Select placeholder="Any size" options={sizes.map((size) => ({ value: size, label: itemSizeLabel(size) }))} value={row.size} onChange={(e) => update(index, { size: e.target.value })} disabled={sizes.length === 0} />
              </Field>
              <Field label="Charged">
                <Select
                  options={unitOptions.map((option) => ({ value: option.value, label: chargedInLoad(option.value) ? `In the load (${option.label.toLowerCase()})` : option.label }))}
                  value={row.unit}
                  onChange={(e) => update(index, { unit: e.target.value as PricingUnit })}
                  disabled={!row.serviceId}
                />
              </Field>
              <Field label="Price (€)" hint={catalogue !== null ? `Catalogue ${formatEuro(catalogue)}` : row.serviceId ? 'No catalogue price' : undefined}>
                <Input inputMode="decimal" value={row.price} onChange={(e) => update(index, { price: e.target.value })} />
              </Field>
              <Field label="Expected" hint={row.itemId ? 'Optional: how many' : 'Choose an item'}>
                <Input type="number" min={1} inputMode="numeric" value={row.itemId ? row.expected : ''} onChange={(e) => update(index, { expected: e.target.value })} disabled={!row.itemId} />
              </Field>
            </div>
          </div>
        );
      })}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <Button variant="secondary" icon={Plus} onClick={() => setRows((current) => [...current, { serviceId: '', itemId: '', size: '', unit: 'per_item', price: '', expected: '' }])}>
        Add price
      </Button>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
