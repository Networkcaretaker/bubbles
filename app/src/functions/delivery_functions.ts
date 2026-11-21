import type { DeliveryZone, ZonePricing } from '../types/delivery_zone_interface';
import { formatEuro } from './catalog_functions';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Delivery zones (Phase 9a) ----------

export const ZONE_PRICING_OPTIONS: (Option<ZonePricing> & { description: string })[] = [
  { value: 'free', label: 'Free', description: 'Regular ports and towns: no charge' },
  { value: 'fixed', label: 'Fixed price', description: 'The same price for each trip' },
  { value: 'per-km', label: 'Per km', description: 'A price per km; the km are entered on each trip' },
];

// What the New delivery zone form starts with
export const NEW_DELIVERY_ZONE: Pick<DeliveryZone, 'name' | 'status' | 'pricing' | 'price' | 'places'> = {
  name: '',
  status: 'active',
  pricing: 'fixed',
  price: null,
  places: [],
};

export const zonePricingLabel = (value?: ZonePricing) => labelFrom(ZONE_PRICING_OPTIONS, value);

// "Free", "€40.00 per trip", "€2.00 per km", "No price"
export function formatZonePrice(zone: Pick<DeliveryZone, 'pricing' | 'price'>): string {
  if (zone.pricing === 'free') return 'Free';
  if (zone.price === null || zone.price === undefined) return 'No price';
  return `${formatEuro(zone.price)} ${zone.pricing === 'per-km' ? 'per km' : 'per trip'}`;
}

// "Port Adriano, Santa Ponsa" → ["Port Adriano", "Santa Ponsa"]: trimmed, blanks and repeats (any case) removed
export function placesFromText(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[,\n]/)
    .map((place) => place.trim().replace(/\s+/g, ' '))
    .filter((place) => {
      const key = place.toLowerCase();
      if (!place || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// The zones that cover a place (any case), e.g. to suggest a zone for a typed town
export const zonesForPlace = (zones: DeliveryZone[], place: string) => {
  const key = place.trim().toLowerCase();
  return key ? zones.filter((zone) => zone.places.some((entry) => entry.toLowerCase() === key)) : [];
};
