import type { Batch, BatchItemLine } from '../types/batch_interface';
import type { CatalogItem, ItemServicePrice, ItemSize } from '../types/item_interface';
import type { PricingUnit, Service } from '../types/service_interface';
import { batchServiceQuantity, chargeByOf, itemLineName } from './batch_functions';
import { chargedInLoad, itemPrice, pricingUnitLabel } from './catalog_functions';
import { plural } from './shared_functions';

// Price preview (Phase 8c, 2026-11-20): what a batch would be charged with the catalogue prices. Prices are without
// IVA; IVA (21%) is added on the work order total. Phase 8d turns these into the work order's charge lines (which
// store their own prices), and 8e adds quotes to the lookup.

export const IVA_RATE = 0.21;

// Where a price came from: the item's size price, the item's price, the service's default, or none
export type PriceSource = 'size' | 'item' | 'service' | 'free' | 'quote' | 'none';

export const PRICE_SOURCE_LABELS: Record<PriceSource, string> = {
  size: 'size price',
  item: 'item price',
  service: 'service default',
  free: 'free',
  quote: 'on quote',
  none: 'no price',
};

export interface ChargePreview {
  key: string;
  batchId: string;
  itemId: string | null; // The item line's item; null for a batch service
  size: ItemSize | null;
  serviceId: string;
  service: string; // Its name
  detail: string; // What it's charged on: "2 loads", "Super King Duvet Cover"
  unit: PricingUnit;
  quantity: number | null; // null = loads / weight not entered
  price: number | null; // null = no price (or on quote)
  source: PriceSource;
  total: number | null; // null = can't be worked out yet (see issue)
  issue?: string; // Why it can't be priced, e.g. "Loads not entered"
  note?: string; // Worth knowing, e.g. "Not listed on the item: service default used"
}

const round2 = (value: number) => Math.round(value * 100) / 100;

function finish(charge: Omit<ChargePreview, 'total'>): ChargePreview {
  if (charge.source === 'free') return { ...charge, price: 0, total: 0 };
  if (charge.source === 'quote') return { ...charge, total: null, issue: charge.issue ?? 'Price on quote' };
  if (charge.quantity === null || charge.price === null) {
    return { ...charge, total: null, issue: charge.issue ?? (charge.price === null ? 'No price set' : 'Quantity missing') };
  }
  return { ...charge, total: round2(charge.quantity * charge.price) };
}

const stateOf = (unit: PricingUnit): PriceSource | null => (unit === 'free' ? 'free' : unit === 'per_quote' ? 'quote' : null);

const serviceDefault = (service: Service | undefined, unit: PricingUnit) => service?.prices.find((entry) => entry.unit === unit)?.price ?? null;

// A service charged on the whole batch (per load / kg / batch). Its price: the items' own price for that service and
// unit when they all agree, else the service's default.
function batchServiceCharge(batch: Batch, serviceId: string, unit: PricingUnit, itemById: Map<string, CatalogItem>, service: Service | undefined): ChargePreview {
  const extra = (batch.extraServices ?? []).some((entry) => entry.serviceId === serviceId);
  const quantity = batchServiceQuantity(batch, unit);
  const detail = unit === 'per_load' ? (batch.loads ? plural(batch.loads, 'load') : 'loads') : unit === 'per_kg' ? (batch.weightKg ? `${batch.weightKg} kg` : 'weight') : pricingUnitLabel(unit).toLowerCase();
  const base = { key: `batch-${serviceId}`, batchId: batch.id, itemId: null, size: null, serviceId, service: service?.name ?? 'Deleted service', detail: extra ? `${detail} (extra)` : detail, unit, quantity };
  const state = stateOf(unit);
  if (state) return finish({ ...base, price: null, source: state });

  const itemPrices = [
    ...new Set(
      (batch.itemLines ?? [])
        .filter((line) => (line.loadServiceIds ?? []).includes(serviceId))
        .map((line) => itemById.get(line.itemId)?.prices?.find((entry) => entry.serviceId === serviceId && entry.unit === unit)?.price)
        .filter((price): price is number => price !== undefined && price !== null),
    ),
  ];
  const issue = quantity === null ? (unit === 'per_kg' ? 'Weight not entered' : 'Loads not entered') : undefined;
  if (itemPrices.length === 1) return finish({ ...base, price: itemPrices[0], source: 'item', issue });
  const fallback = serviceDefault(service, unit);
  return finish({
    ...base,
    price: fallback,
    source: fallback === null ? 'none' : 'service',
    issue,
    note: itemPrices.length > 1 ? 'Items have different prices for this: service default used' : undefined,
  });
}

// The item's row for a service charged per item: its per-item row, else any row not charged in the load
const perItemRow = (item: CatalogItem | undefined, serviceId: string): ItemServicePrice | undefined =>
  item?.prices?.find((entry) => entry.serviceId === serviceId && entry.unit === 'per_item') ??
  item?.prices?.find((entry) => entry.serviceId === serviceId && !chargedInLoad(entry.unit));

// One service on one item line, charged on its quantity
function lineCharge(batchId: string, line: BatchItemLine, serviceId: string, itemById: Map<string, CatalogItem>, service: Service | undefined): ChargePreview {
  const item = itemById.get(line.itemId);
  const row = perItemRow(item, serviceId);
  const base = { key: `${line.id}-${serviceId}`, batchId, itemId: line.itemId, size: line.size ?? null, serviceId, service: service?.name ?? 'Deleted service', detail: itemLineName(line, itemById), quantity: line.quantity };
  if (row) {
    const state = stateOf(row.unit);
    if (state) return finish({ ...base, unit: row.unit, price: null, source: state });
    const { price, source } = itemPrice(row, service, line.size ?? undefined);
    return finish({ ...base, unit: row.unit, price, source: price === null ? 'none' : source === 'none' ? 'none' : source });
  }
  // Not listed per item on the item: the service's per-item default, flagged
  const fallback = serviceDefault(service, 'per_item');
  return finish({
    ...base,
    unit: 'per_item',
    price: fallback,
    source: fallback === null ? 'none' : 'service',
    note: `${item?.name ?? 'The item'} has no per-item price for this`,
  });
}

// Every charge for a batch: its batch services (per load / kg / batch), then each line's per-item services. When the
// batch is charged per item, the lines' in-the-load services are charged per item too.
export function batchCharges(batch: Batch, itemById: Map<string, CatalogItem>, serviceById: Map<string, Service>): ChargePreview[] {
  if (batch.status === 'rejoined') return [];
  const charges = (batch.services ?? []).map((entry) => batchServiceCharge(batch, entry.serviceId, entry.unit, itemById, serviceById.get(entry.serviceId)));
  const perItemLoad = chargeByOf(batch) === 'item';
  for (const line of batch.itemLines ?? []) {
    const ids = [...(perItemLoad ? (line.loadServiceIds ?? []) : []), ...(line.serviceIds ?? [])];
    for (const serviceId of [...new Set(ids)]) charges.push(lineCharge(batch.id, line, serviceId, itemById, serviceById.get(serviceId)));
  }
  return charges;
}

export interface ChargesTotal {
  net: number; // Without IVA, of the charges that could be worked out
  iva: number;
  total: number;
  unpriced: number; // Charges that couldn't be worked out (no price, quantity missing, on quote)
}

export function chargesTotal(charges: ChargePreview[]): ChargesTotal {
  const net = round2(charges.reduce((sum, charge) => sum + (charge.total ?? 0), 0));
  const iva = round2(net * IVA_RATE);
  return { net, iva, total: round2(net + iva), unpriced: charges.filter((charge) => charge.total === null).length };
}
