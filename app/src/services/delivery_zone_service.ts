import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { DeliveryZone } from '../types/delivery_zone_interface';
import { placesFromText } from '../functions/delivery_functions';

const base = createCrudService<DeliveryZone>('delivery-zones', { label: 'delivery zone', sort: [orderBy('name')] });

// A zone needs a name; a fixed or per-km zone needs a price of 0 or more, a free zone has none. Places are tidied.
function checked<T extends Partial<DeliveryZone>>(data: T, current?: DeliveryZone): T {
  const merged = { ...current, ...data };
  const result: T = { ...data };
  if ('name' in data) {
    const name = (data.name ?? '').trim();
    if (!name) throw new AppError('A delivery zone needs a name.', 'invalid');
    result.name = name;
  }
  if ('pricing' in data || 'price' in data) {
    if (merged.pricing === 'free') result.price = null;
    else {
      const price = merged.price;
      if (price === null || price === undefined || !Number.isFinite(price) || price < 0) {
        throw new AppError(`${merged.name ?? 'The zone'}: enter a price of 0 or more ${merged.pricing === 'per-km' ? 'per km' : 'per trip'}.`, 'invalid');
      }
      result.price = Math.round(price * 100) / 100;
    }
  }
  if (data.places) result.places = placesFromText(data.places.join(','));
  return result;
}

export const deliveryZoneService = {
  ...base,

  create: (data: NewRecord<DeliveryZone>) => base.create(checked({ ...data, places: data.places ?? [], notes: data.notes ?? [] })),

  async update(id: string, changes: RecordChanges<DeliveryZone>) {
    const needsCurrent = 'pricing' in changes || 'price' in changes;
    return base.update(id, checked(changes, needsCurrent ? await base.getOne(id) : undefined));
  },

  // Refused while a Client Job or a trip uses the zone
  async remove(id: string): Promise<void> {
    const zone = await base.getOne(id);
    await assertNotInUse(zone.name, USED_BY['delivery-zones'], id, 'Set it to Inactive instead.');
    await base.remove(id);
  },
};
