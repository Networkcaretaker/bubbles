import { useState } from 'react';
import type { FormEvent } from 'react';
import type { DeliveryZone, DeliveryZoneStatus, ZonePricing } from '../../types/delivery_zone_interface';
import { Choice, Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import type { SectionFormProps } from '../../components/ui/Form';
import { STATUS_OPTIONS, toPrice } from '../../functions/catalog_functions';
import { ZONE_PRICING_OPTIONS, placesFromText } from '../../functions/delivery_functions';
import { numberToText } from '../../functions/shared_functions';

// Everything about a zone in one small form (also used to add one)
export type DeliveryZoneValues = Pick<DeliveryZone, 'name' | 'status' | 'pricing' | 'price' | 'places'>;

export function DeliveryZoneForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: SectionFormProps<DeliveryZoneValues>) {
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState<DeliveryZoneStatus>(initial.status);
  const [pricing, setPricing] = useState<ZonePricing>(initial.pricing);
  const [price, setPrice] = useState(numberToText(initial.price));
  const [places, setPlaces] = useState(initial.places.join(', '));
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const amount = pricing === 'free' ? null : toPrice(price);
    const found = {
      name: name.trim() ? undefined : 'Enter a name, e.g. Zone 2',
      price: pricing !== 'free' && amount === null ? `Enter a price ${pricing === 'per-km' ? 'per km, e.g. 2' : 'per trip, e.g. 40'}` : undefined,
    };
    setErrors(found);
    if (found.name || found.price) return;
    await onSubmit({ name: name.trim(), status, pricing, price: amount, places: placesFromText(places) });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <FieldRow>
        <Field label="Name" required error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} placeholder="e.g. Zone 2" />
        </Field>
        <Field label="Status" hint="Inactive zones are kept but not offered">
          <Select options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value as DeliveryZoneStatus)} />
        </Field>
      </FieldRow>
      <Choice
        label="Price"
        options={ZONE_PRICING_OPTIONS}
        value={pricing}
        onChange={setPricing}
        hint={ZONE_PRICING_OPTIONS.find((option) => option.value === pricing)?.description}
      />
      {pricing !== 'free' && (
        <Field label={pricing === 'per-km' ? 'Price per km (€, without IVA)' : 'Price per trip (€, without IVA)'} required error={errors.price}>
          <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(errors.price)} />
        </Field>
      )}
      <Field label="Ports and towns" hint="Separate them with commas, e.g. Port Adriano, Santa Ponsa, Andratx">
        <Textarea rows={2} value={places} onChange={(e) => setPlaces(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
