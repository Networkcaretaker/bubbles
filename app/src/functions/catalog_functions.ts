import type { PricingUnit, Service, ServiceCategory, ServiceProvider, ServiceStatus } from '../types/service_interface';
import type { CatalogItem, ItemCategory, ItemDrying, ItemServicePrice, ItemSize, ItemStatus } from '../types/item_interface';
import { labelFrom } from './shared_functions';

// Labels for dropdowns, filters and badges

export const SERVICE_CATEGORY_OPTIONS: { value: ServiceCategory; label: string }[] = [
  { value: 'machine-service', label: 'Machine Service' },
  { value: 'ironing-and-pressing', label: 'Ironing & Pressing' },
  { value: 'specialist-cleaning', label: 'Specialist Cleaning' },
  { value: 'specialist-treatment', label: 'Specialist Treatment' },
  { value: 'cleaning-service', label: 'Cleaning Service' },
  { value: 'alteration-and-repair', label: 'Alteration & Repair' },
  { value: 'logistics-and-storage', label: 'Logistics & Storage' },
  { value: 'other-services', label: 'Other Services' },
];

export const PRICING_UNIT_OPTIONS: { value: PricingUnit; label: string }[] = [
  { value: 'per_item', label: 'Per item' },
  { value: 'per_kg', label: 'Per kg' },
  { value: 'per_load', label: 'Per load' },
  { value: 'per_sqm', label: 'Per m²' },
  { value: 'per_batch', label: 'Per batch' },
  { value: 'per_km', label: 'Per km' },
  { value: 'fixed', label: 'Fixed price' },
  { value: 'per_quote', label: 'By quote' },
  { value: 'free', label: 'Free' },
];

export const ITEM_CATEGORY_OPTIONS: { value: ItemCategory; label: string }[] = [
  { value: 'bed-linen', label: 'Bed Linen' },
  { value: 'bedding', label: 'Bedding' },
  { value: 'towel', label: 'Towels' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'dining', label: 'Dining' },
  { value: 'service', label: 'Service' },
  { value: 'delicates', label: 'Delicates' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'uniforms', label: 'Uniforms' },
  { value: 'sport', label: 'Sport' },
  { value: 'workwear', label: 'Workwear' },
  { value: 'wetwear', label: 'Wetwear' },
  { value: 'soft-furnishings', label: 'Soft Furnishings' },
  { value: 'home-upholstery', label: 'Home Upholstery' },
  { value: 'boat-upholstery', label: 'Boat Upholstery' },
  { value: 'carpets', label: 'Carpets' },
  { value: 'other', label: 'Other' },
];

export const ITEM_SIZE_OPTIONS: { value: ItemSize; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'single', label: 'Single' },
  { value: 'double', label: 'Double' },
  { value: 'queen', label: 'Queen' },
  { value: 'king', label: 'King' },
  { value: 'superking', label: 'Super King' },
  { value: 'emperor', label: 'Emperor' },
  { value: 'xs', label: 'XS' },
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'xl', label: 'XL' },
  { value: 'xxl', label: 'XXL' },
  { value: 'xxxl', label: 'XXXL' },
];

export const STATUS_OPTIONS: { value: ServiceStatus & ItemStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export const DRYING_OPTIONS: { value: ItemDrying; label: string }[] = [
  { value: 'tumble', label: 'Tumble dry' },
  { value: 'hang', label: 'Hang dry (1–2 days)' },
  { value: 'none', label: 'Not dried here' },
];

export const PROVIDER_OPTIONS: { value: ServiceProvider; label: string }[] = [
  { value: 'in-house', label: 'In-house' },
  { value: 'outsourced', label: 'Outsourced' },
];


export const serviceCategoryLabel = (value?: ServiceCategory) => labelFrom(SERVICE_CATEGORY_OPTIONS, value);
export const pricingUnitLabel = (value?: PricingUnit) => labelFrom(PRICING_UNIT_OPTIONS, value);
export const itemCategoryLabel = (value?: ItemCategory) => labelFrom(ITEM_CATEGORY_OPTIONS, value);
export const itemSizeLabel = (value?: ItemSize) => labelFrom(ITEM_SIZE_OPTIONS, value);
export const dryingLabel = (value?: ItemDrying) => labelFrom(DRYING_OPTIONS, value);
// Services without a provider were added before it existed and count as in-house
export const serviceProvider = (service: Pick<Service, 'provider'>): ServiceProvider => service.provider ?? 'in-house';
export const providerLabel = (service: Pick<Service, 'provider'>) => labelFrom(PROVIDER_OPTIONS, serviceProvider(service));

// An item is washed here or goes to a vendor, not both (James, 2026-12-14): an in-house Machine Service (e.g. Wash & Dry)
// and an outsourced service (e.g. Dry Cleaning) can't be on the same item. Other in-house ones, like ironing, go with either.
type RuledService = Pick<Service, 'category' | 'provider'> | undefined;
const isOutsourced = (service: RuledService) => Boolean(service && serviceProvider(service) === 'outsourced');
const isInHouseMachine = (service: RuledService) => Boolean(service && service.category === 'machine-service' && serviceProvider(service) === 'in-house');
export const servicesClash = (a: RuledService, b: RuledService) => (isOutsourced(a) && isInHouseMachine(b)) || (isInHouseMachine(a) && isOutsourced(b));

// Ticks or unticks a service on an item line, in the list it's in (per item, or in the load). Ticking one takes off any
// it clashes with, from both lists.
export function toggleLineService<T extends { serviceIds: string[]; loadServiceIds: string[] }>(
  chosen: T,
  list: 'serviceIds' | 'loadServiceIds',
  id: string,
  services: (Pick<Service, 'id' | 'category' | 'provider'>)[],
): { serviceIds: string[]; loadServiceIds: string[] } {
  const { serviceIds, loadServiceIds } = chosen;
  if (chosen[list].includes(id)) return { serviceIds, loadServiceIds, [list]: chosen[list].filter((entry) => entry !== id) };
  const byId = new Map(services.map((service) => [service.id, service]));
  const keep = (ids: string[]) => ids.filter((entry) => !servicesClash(byId.get(entry), byId.get(id)));
  const kept = { serviceIds: keep(serviceIds), loadServiceIds: keep(loadServiceIds) };
  return { ...kept, [list]: [...kept[list], id] };
}

// Does this choice of services include both kinds? Then the form says only one can be ticked
export const offersBothKinds = (services: Pick<Service, 'category' | 'provider'>[]) => services.some(isOutsourced) && services.some(isInHouseMachine);
export const WASH_OR_VENDOR_HINT = 'Washed here or sent to a vendor, not both: ticking one unticks the other.';

// The item's usual services (its default process), in order
export const usualServices = (item: Pick<CatalogItem, 'prices'> | undefined): ItemServicePrice[] => (item?.prices ?? []).filter((entry) => entry.usual);

// "Wash & Dry → Roller Ironing", or '' when there are none
export const formatProcess = (entries: Pick<ItemServicePrice, 'serviceId'>[], services: Map<string, Pick<Service, 'name'>>) =>
  entries.map((entry) => services.get(entry.serviceId)?.name ?? 'Deleted service').join(' → ');

// How a row is charged: per item, or with the load (on the batch's loads, kg or the batch)
export const chargedInLoad = (unit: PricingUnit) => unit === 'per_load' || unit === 'per_kg' || unit === 'per_batch';
export const chargedLabel = (unit: PricingUnit) => (unit === 'per_item' ? 'per item' : chargedInLoad(unit) ? `in the load (${pricingUnitLabel(unit).toLowerCase()})` : pricingUnitLabel(unit).toLowerCase());

// Items that have this service as usual
export const itemsWithDefaultService = (items: CatalogItem[], serviceId: string) =>
  items.filter((item) => usualServices(item).some((entry) => entry.serviceId === serviceId));

// ---------- Catalogue check ----------

export interface CatalogueIssue {
  itemId?: string;
  serviceId?: string;
  message: string;
}

// Things to tidy in the catalogue: active items with no usual services, usual services without a price, items using
// a deleted or inactive service, and active services no item lists
export function catalogueIssues(items: CatalogItem[], services: Service[]): CatalogueIssue[] {
  const serviceById = new Map(services.map((service) => [service.id, service]));
  const issues: CatalogueIssue[] = [];
  for (const item of items.filter((entry) => entry.status !== 'inactive')) {
    if (usualServices(item).length === 0) issues.push({ itemId: item.id, message: `${item.name}: no usual services, so batches won't fill any in` });
    for (const entry of item.prices ?? []) {
      const service = serviceById.get(entry.serviceId);
      if (!service) {
        issues.push({ itemId: item.id, message: `${item.name}: lists a deleted service` });
        continue;
      }
      if (service.status === 'inactive') issues.push({ itemId: item.id, message: `${item.name}: ${service.name} is inactive` });
      if (entry.usual && !unitHasNoPrice(entry.unit) && itemPrice(entry, service).price === null && !(entry.sizePrices ?? []).length) {
        issues.push({ itemId: item.id, message: `${item.name}: ${service.name} ${pricingUnitLabel(entry.unit).toLowerCase()} is usual but has no price` });
      }
    }
  }
  for (const service of services.filter((entry) => entry.status !== 'inactive')) {
    const logistics = service.category === 'logistics-and-storage';
    if (!logistics && !items.some((item) => (item.prices ?? []).some((entry) => entry.serviceId === service.id))) {
      issues.push({ serviceId: service.id, message: `${service.name}: no item lists it` });
    }
  }
  return issues;
}

// Services normally sent to this vendor
export const servicesForVendor = (services: Service[], vendorId: string) =>
  services.filter((service) => service.defaultVendorId === vendorId);

// Units that don't need a price typed in
export const unitHasNoPrice = (unit: PricingUnit) => unit === 'free' || unit === 'per_quote';

const euro = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });

// "€12.50"
export const formatEuro = (amount: number) => euro.format(amount);

// "€7.50 per kg", "Free", "By quote"
export function formatPrice(price: number | null | undefined, unit: PricingUnit): string {
  if (unit === 'free') return 'Free';
  if (unit === 'per_quote') return 'By quote';
  if (price === null || price === undefined) return 'No price';
  const amount = euro.format(price);
  return unit === 'fixed' ? amount : `${amount} ${pricingUnitLabel(unit).toLowerCase()}`;
}

// Turns typed text into a price number, or null when empty or not a valid amount
export function toPrice(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) / 100 : null;
}

// What an item costs for one service and size:
// the size's own price, else the item's price for that service, else the service's default for that unit.
export function itemPrice(
  itemPriceEntry: ItemServicePrice,
  service: Service | undefined,
  size?: ItemSize,
): { price: number | null; source: 'size' | 'item' | 'service' | 'none' } {
  const sizePrice = size ? itemPriceEntry.sizePrices?.find((entry) => entry.size === size)?.price : undefined;
  if (sizePrice !== undefined && sizePrice !== null) return { price: sizePrice, source: 'size' };
  if (itemPriceEntry.price !== undefined && itemPriceEntry.price !== null) return { price: itemPriceEntry.price, source: 'item' };
  const fallback = service?.prices.find((entry) => entry.unit === itemPriceEntry.unit)?.price;
  if (fallback !== undefined && fallback !== null) return { price: fallback, source: 'service' };
  return { price: null, source: 'none' };
}

// Items that have a price for this service
export const itemsUsingService = (items: CatalogItem[], serviceId: string) =>
  items.filter((item) => item.prices?.some((entry) => entry.serviceId === serviceId));
