import type { Batch, BatchItemLine } from '../types/batch_interface';
import type { CatalogItem, ItemServicePrice, ItemSize } from '../types/item_interface';
import type { PricingUnit, Service } from '../types/service_interface';
import type { Quote, QuotePrice } from '../types/quote_interface';
import { batchServiceQuantity, chargeByOf, itemLineName } from './batch_functions';
import { chargedInLoad, itemPrice, pricingUnitLabel } from './catalog_functions';
import { quoteNumber } from './quote_functions';
import { plural } from './shared_functions';

// Price preview (Phase 8c, 2026-11-20): what a batch would be charged. Prices are without IVA; IVA (21%) is added on
// the work order total. Phase 8d turns these into the work order's charge lines (which store their own prices).
// Phase 8f: the applying quotes come first: a quote's own price for the service, else its discount off the catalogue.

export const IVA_RATE = 0.21;

// Where a price came from: the item's size price, the item's price, the service's default, free, a quote's price, the
// catalogue less a quote's discount, a "per quote" service with no quote price yet, or none
export type PriceSource = 'size' | 'item' | 'service' | 'free' | 'quote' | 'discount' | 'on-quote' | 'none';

export const PRICE_SOURCE_LABELS: Record<PriceSource, string> = {
  size: 'size price',
  item: 'item price',
  service: 'service default',
  free: 'free',
  quote: 'quote price',
  discount: 'discounted',
  'on-quote': 'on quote',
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
  quoteId?: string; // The quote its price or discount came from
  priceNote?: string; // "QU-0004 price", "10% off · QU-0004": kept on the charge line
}

const round2 = (value: number) => Math.round(value * 100) / 100;

function finish(charge: Omit<ChargePreview, 'total'>): ChargePreview {
  if (charge.source === 'free') return { ...charge, price: 0, total: 0 };
  if (charge.source === 'on-quote') return { ...charge, total: null, issue: charge.issue ?? 'Price on quote' };
  if (charge.quantity === null || charge.price === null) {
    return { ...charge, total: null, issue: charge.issue ?? (charge.price === null ? 'No price set' : 'Quantity missing') };
  }
  return { ...charge, total: round2(charge.quantity * charge.price) };
}

const stateOf = (unit: PricingUnit): PriceSource | null => (unit === 'free' ? 'free' : unit === 'per_quote' ? 'on-quote' : null);

const serviceDefault = (service: Service | undefined, unit: PricingUnit) => service?.prices.find((entry) => entry.unit === unit)?.price ?? null;

// How a quote can price a charge
interface QuoteContext {
  items: { itemId: string; size: ItemSize | null }[]; // The item(s) it's charged on (a batch service: the lines in the load)
  unitFits: (unit: PricingUnit) => boolean; // For a "per quote" service: the units the quote's price may use
  quantityFor: (unit: PricingUnit) => { quantity: number | null; issue?: string }; // When the quote's unit differs
}

// A quote's price for a service: the most specific first (this item and size, this item in any size), agreed by every
// item it's charged on, else its price for any item
function quotePriceFor(quote: Quote, serviceId: string, unitFits: (unit: PricingUnit) => boolean, items: QuoteContext['items']): QuotePrice | undefined {
  const fits = quote.prices.filter((price) => price.serviceId === serviceId && unitFits(price.unit));
  if (items.length > 0) {
    const perItem = items.map(
      (item) => fits.find((price) => price.itemId === item.itemId && price.size !== null && price.size === item.size) ?? fits.find((price) => price.itemId === item.itemId && price.size === null),
    );
    const found = perItem.filter((price): price is QuotePrice => Boolean(price));
    if (found.length === items.length && new Set(found.map((price) => `${price.unit}|${price.price}`)).size === 1) return found[0];
  }
  return fits.find((price) => price.itemId === null);
}

// The catalogue charge with the applying quotes on top (nearest first): a quote's own price wins, else the first
// discount comes off the catalogue price. Free stays free.
function withQuotes(charge: Omit<ChargePreview, 'total'>, quotes: Quote[], context: QuoteContext): Omit<ChargePreview, 'total'> {
  if (quotes.length === 0 || charge.source === 'free') return charge;
  const unitFits = charge.source === 'on-quote' ? context.unitFits : (unit: PricingUnit) => unit === charge.unit;
  for (const quote of quotes) {
    const price = quotePriceFor(quote, charge.serviceId, unitFits, context.items);
    if (!price) continue;
    const { quantity, issue } = price.unit === charge.unit ? { quantity: charge.quantity, issue: charge.issue } : context.quantityFor(price.unit);
    return { ...charge, unit: price.unit, quantity, issue, price: price.price, source: 'quote', note: undefined, quoteId: quote.id, priceNote: `${quoteNumber(quote)} price` };
  }
  const discounted = quotes.find((quote) => quote.discountPercent);
  const catalogue = charge.source === 'size' || charge.source === 'item' || charge.source === 'service';
  if (discounted?.discountPercent && catalogue && charge.price !== null) {
    return {
      ...charge,
      price: round2((charge.price * (100 - discounted.discountPercent)) / 100),
      source: 'discount',
      quoteId: discounted.id,
      priceNote: `${discounted.discountPercent}% off · ${quoteNumber(discounted)}`,
    };
  }
  return charge;
}

const missingText = (unit: PricingUnit) => (unit === 'per_kg' ? 'Weight not entered' : 'Loads not entered');

// A service charged on the whole batch (per load / kg / batch). Its catalogue price: the items' own price for that
// service and unit when they all agree, else the service's default.
function batchServiceCharge(batch: Batch, serviceId: string, unit: PricingUnit, itemById: Map<string, CatalogItem>, service: Service | undefined, quotes: Quote[]): ChargePreview {
  const extra = (batch.extraServices ?? []).some((entry) => entry.serviceId === serviceId);
  const quantity = batchServiceQuantity(batch, unit);
  const detailOf = (chargedUnit: PricingUnit) => {
    const text = chargedUnit === 'per_load' ? (batch.loads ? plural(batch.loads, 'load') : 'loads') : chargedUnit === 'per_kg' ? (batch.weightKg ? `${batch.weightKg} kg` : 'weight') : pricingUnitLabel(chargedUnit).toLowerCase();
    return extra ? `${text} (extra)` : text;
  };
  const base = { key: `batch-${serviceId}`, batchId: batch.id, itemId: null, size: null, serviceId, service: service?.name ?? 'Deleted service', detail: detailOf(unit), unit, quantity };
  const linesInLoad = (batch.itemLines ?? []).filter((line) => (line.loadServiceIds ?? []).includes(serviceId));
  const context: QuoteContext = {
    items: linesInLoad.map((line) => ({ itemId: line.itemId, size: line.size ?? null })),
    unitFits: chargedInLoad,
    quantityFor: (quoteUnit) => {
      const counted = batchServiceQuantity(batch, quoteUnit);
      return { quantity: counted, issue: counted === null ? missingText(quoteUnit) : undefined };
    },
  };
  const priced = (charge: Omit<ChargePreview, 'total'>) => {
    const quoted = withQuotes(charge, quotes, context);
    return finish(quoted.unit === unit ? quoted : { ...quoted, detail: detailOf(quoted.unit) });
  };

  const state = stateOf(unit);
  if (state) return priced({ ...base, price: null, source: state });

  const itemPrices = [
    ...new Set(
      linesInLoad
        .map((line) => itemById.get(line.itemId)?.prices?.find((entry) => entry.serviceId === serviceId && entry.unit === unit)?.price)
        .filter((price): price is number => price !== undefined && price !== null),
    ),
  ];
  const issue = quantity === null ? missingText(unit) : undefined;
  if (itemPrices.length === 1) return priced({ ...base, price: itemPrices[0], source: 'item', issue });
  const fallback = serviceDefault(service, unit);
  return priced({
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
function lineCharge(batchId: string, line: BatchItemLine, serviceId: string, itemById: Map<string, CatalogItem>, service: Service | undefined, quotes: Quote[]): ChargePreview {
  const item = itemById.get(line.itemId);
  const row = perItemRow(item, serviceId);
  const base = { key: `${line.id}-${serviceId}`, batchId, itemId: line.itemId, size: line.size ?? null, serviceId, service: service?.name ?? 'Deleted service', detail: itemLineName(line, itemById), quantity: line.quantity };
  const context: QuoteContext = {
    items: [{ itemId: line.itemId, size: line.size ?? null }],
    unitFits: (unit) => !chargedInLoad(unit) && unit !== 'per_quote' && unit !== 'free',
    quantityFor: () => ({ quantity: line.quantity }),
  };
  const priced = (charge: Omit<ChargePreview, 'total'>) => finish(withQuotes(charge, quotes, context));

  if (row) {
    const state = stateOf(row.unit);
    if (state) return priced({ ...base, unit: row.unit, price: null, source: state });
    const { price, source } = itemPrice(row, service, line.size ?? undefined);
    return priced({ ...base, unit: row.unit, price, source: price === null ? 'none' : source === 'none' ? 'none' : source });
  }
  // Not listed per item on the item: the service's per-item default, flagged
  const fallback = serviceDefault(service, 'per_item');
  return priced({
    ...base,
    unit: 'per_item',
    price: fallback,
    source: fallback === null ? 'none' : 'service',
    note: `${item?.name ?? 'The item'} has no per-item price for this`,
  });
}

// Every charge for a batch: its batch services (per load / kg / batch), then each line's per-item services. When the
// batch is charged per item, the lines' in-the-load services are charged per item too. `quotes` are the work order's
// applying quotes, nearest first (applyingQuotes).
export function batchCharges(batch: Batch, itemById: Map<string, CatalogItem>, serviceById: Map<string, Service>, quotes: Quote[] = []): ChargePreview[] {
  if (batch.status === 'rejoined') return [];
  const charges = (batch.services ?? []).map((entry) => batchServiceCharge(batch, entry.serviceId, entry.unit, itemById, serviceById.get(entry.serviceId), quotes));
  const perItemLoad = chargeByOf(batch) === 'item';
  for (const line of batch.itemLines ?? []) {
    const ids = [...(perItemLoad ? (line.loadServiceIds ?? []) : []), ...(line.serviceIds ?? [])];
    for (const serviceId of [...new Set(ids)]) charges.push(lineCharge(batch.id, line, serviceId, itemById, serviceById.get(serviceId), quotes));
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
