import type { Batch } from '../types/batch_interface';
import type { CatalogItem, ItemSize } from '../types/item_interface';
import type { PricingUnit, Service } from '../types/service_interface';
import type { Quote } from '../types/quote_interface';
import type { ChargeLine, ChargeSource } from '../types/work_order_interface';
import { itemLineName } from './batch_functions';
import { formatEuro, pricingUnitLabel } from './catalog_functions';
import { IVA_RATE, batchCharges } from './pricing_functions';
import { fixedPriceQuote, quoteNumber } from './quote_functions';
import type { ChargePreview } from './pricing_functions';

// A work order's charge lines (Phase 8d): suggested from the batches' price previews, grouped by service + item + size +
// unit + price across all batches, then confirmed (stored with their prices) and kept up to date on request.

// A line suggested from the batches. quantity / unitPrice are null when it can't be priced yet (see issue).
export interface SuggestedLine {
  key: string;
  serviceId: string | null; // null on an "As quoted" line
  itemId: string | null;
  size: ItemSize | null;
  description: string;
  unit: PricingUnit;
  quantity: number | null;
  unitPrice: number | null;
  source: ChargeSource | null; // null = not priced
  batchIds: string[];
  quoteId?: string; // The quote its price, discount or fixed price came from
  priceNote?: string; // "QU-0004 price", "10% off · QU-0004", "Fixed price · QU-0004"
  issue?: string; // Why it can't be priced: "Loads not entered", "No price set", "Price on quote"
}

const round2 = (value: number) => Math.round(value * 100) / 100;
export const lineAmount = (quantity: number, unitPrice: number) => round2(quantity * unitPrice);

const previewSource = (charge: ChargePreview): ChargeSource | null =>
  charge.source === 'none' || charge.source === 'on-quote' || charge.total === null ? null : charge.source;

// A fixed-price quote's one line: "As quoted · Villa Sol one-off (QU-0004)" × 1 at the fixed price
function asQuotedLine(quote: Quote, fixedPrice: number, batches: Batch[]): SuggestedLine {
  return {
    key: `quote|${quote.id}`,
    serviceId: null,
    itemId: null,
    size: null,
    description: `As quoted · ${quote.name} (${quoteNumber(quote)})`,
    unit: 'fixed',
    quantity: 1,
    unitPrice: fixedPrice,
    source: 'quote',
    batchIds: batches.filter((batch) => batch.status !== 'rejoined').map((batch) => batch.id),
    quoteId: quote.id,
    priceNote: `Fixed price · ${quoteNumber(quote)}`,
  };
}

// The grouping key: service | item | size | unit | price ('?' when not priced)
const keyOf = (charge: ChargePreview) => [charge.serviceId, charge.itemId ?? '', charge.size ?? '', charge.unit, charge.price ?? '?'].join('|');

// The batches' charges grouped across the work order: one line per service + item + size + unit + price, with the
// quantities added up ("Wash, Dry & Fold × 7 loads"). Batch services first, then the items' services. `quotes` are the
// work order's applying quotes, nearest first (Phase 8f); a fixed-price quote makes it one "As quoted" line instead.
export function suggestCharges(batches: Batch[], itemById: Map<string, CatalogItem>, serviceById: Map<string, Service>, quotes: Quote[] = []): SuggestedLine[] {
  const fixed = fixedPriceQuote(quotes);
  if (fixed && fixed.fixedPrice !== null) return [asQuotedLine(fixed, fixed.fixedPrice, batches)];
  const groups = new Map<string, SuggestedLine>();
  for (const charge of batches.flatMap((batch) => batchCharges(batch, itemById, serviceById, quotes))) {
    const key = keyOf(charge);
    const existing = groups.get(key);
    const priced = previewSource(charge) !== null;
    if (existing) {
      existing.quantity = existing.quantity === null || charge.quantity === null ? null : round2(existing.quantity + charge.quantity);
      if (!existing.batchIds.includes(charge.batchId)) existing.batchIds.push(charge.batchId);
      if (!priced) existing.issue = existing.issue ?? charge.issue;
      if (existing.quantity === null) existing.issue = existing.issue ?? charge.issue;
      continue;
    }
    const itemName = charge.itemId ? itemLineName({ itemId: charge.itemId, size: charge.size }, itemById) : '';
    groups.set(key, {
      key,
      serviceId: charge.serviceId,
      itemId: charge.itemId,
      size: charge.size,
      description: itemName ? `${charge.service} · ${itemName}` : charge.service,
      unit: charge.unit,
      quantity: charge.quantity,
      unitPrice: charge.source === 'free' ? 0 : charge.price,
      source: previewSource(charge),
      batchIds: [charge.batchId],
      issue: charge.issue,
      quoteId: charge.quoteId,
      priceNote: charge.priceNote,
    });
  }
  const lines = [...groups.values()].map((line) => (line.quantity === null || line.unitPrice === null ? { ...line, source: null } : line));
  return lines.sort((a, b) => Number(Boolean(a.itemId)) - Number(Boolean(b.itemId)) || a.description.localeCompare(b.description));
}

export const isPriced = (line: SuggestedLine): line is SuggestedLine & { quantity: number; unitPrice: number; source: ChargeSource } =>
  line.quantity !== null && line.unitPrice !== null && line.source !== null;

// A priced suggestion as a stored charge line
export function toChargeLine(line: SuggestedLine & { quantity: number; unitPrice: number; source: ChargeSource }, id: string): ChargeLine {
  return {
    id,
    key: line.key,
    serviceId: line.serviceId,
    itemId: line.itemId,
    size: line.size,
    description: line.description,
    unit: line.unit,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    ivaRate: IVA_RATE,
    amount: lineAmount(line.quantity, line.unitPrice),
    source: line.source,
    batchIds: line.batchIds,
    quoteId: line.quoteId ?? null,
    priceNote: line.priceNote ?? null,
    changedBy: null,
  };
}

export interface ChargeTotals {
  net: number;
  iva: number;
  total: number;
}

// Net, IVA (each line at its own rate) and total
export function chargeTotals(lines: Pick<ChargeLine, 'amount' | 'ivaRate'>[]): ChargeTotals {
  const net = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  const iva = round2(lines.reduce((sum, line) => sum + line.amount * line.ivaRate, 0));
  return { net, iva, total: round2(net + iva) };
}

// The stored lines brought up to date with the batches ("Update from batches"):
//  - manual lines and lines changed by hand are kept as they are
//  - a suggestion matching a stored line (same key) updates its quantity and batches; new ones are added
//  - stored lines the batches no longer suggest are dropped
// Suggestions that can't be priced (and have no hand-changed line) are returned separately: they must be priced
// before saving.
export function updateFromBatches(stored: ChargeLine[], suggested: SuggestedLine[], newId: () => string): { lines: ChargeLine[]; unpriced: SuggestedLine[] } {
  const kept = stored.filter((line) => line.key === null || line.changedBy);
  const keptKeys = new Set(kept.map((line) => line.key));
  const lines: ChargeLine[] = [];
  const unpriced: SuggestedLine[] = [];
  for (const suggestion of suggested) {
    if (keptKeys.has(suggestion.key)) continue;
    if (!isPriced(suggestion)) {
      unpriced.push(suggestion);
      continue;
    }
    const existing = stored.find((line) => line.key === suggestion.key && !line.changedBy);
    lines.push(toChargeLine(suggestion, existing?.id ?? newId()));
  }
  // Batch-suggested lines first (in suggestion order), then the kept ones in their stored order
  return { lines: [...lines, ...kept], unpriced };
}

// What differs between the stored lines and the batches now, in words (empty = up to date)
export function chargeDifferences(stored: ChargeLine[], suggested: SuggestedLine[]): string[] {
  const { lines, unpriced } = updateFromBatches(stored, suggested, () => 'new');
  const differences: string[] = [];
  const quantityText = (line: Pick<ChargeLine, 'quantity' | 'unit'>) => `${line.quantity} ${pricingUnitLabel(line.unit).toLowerCase()}`;
  // The same service + item + size + unit at a new price (e.g. a quote now applies): said as a price change
  const withoutPrice = (key: string | null) => (key && !key.startsWith('quote|') ? key.slice(0, key.lastIndexOf('|')) : key);
  const goneReason = (key: string | null) =>
    key?.startsWith('quote|') ? 'The quote no longer applies' : key?.startsWith('trip|') ? 'The trip was removed' : 'No longer in the batches';
  const gone = stored.filter((line) => line.key !== null && !line.changedBy && !lines.some((entry) => entry.key === line.key));
  const repriced = new Set<string>();
  for (const line of lines) {
    const before = stored.find((entry) => entry.key === line.key);
    const previous = before ? undefined : gone.find((entry) => withoutPrice(entry.key) === withoutPrice(line.key) && !repriced.has(entry.id));
    if (previous) {
      repriced.add(previous.id);
      differences.push(`${line.description}: price ${formatEuro(previous.unitPrice)} → ${formatEuro(line.unitPrice)}${line.priceNote ? ` (${line.priceNote})` : ''}`);
    } else if (!before) differences.push(`New: ${line.description} × ${quantityText(line)}`);
    else if (before.quantity !== line.quantity) differences.push(`${line.description}: ${before.quantity} → ${line.quantity}`);
  }
  for (const line of gone.filter((entry) => !repriced.has(entry.id))) {
    differences.push(`${goneReason(line.key)}: ${line.description} (${formatEuro(line.amount)})`);
  }
  for (const line of unpriced) differences.push(`New, not priced yet: ${line.description} (${line.issue ?? 'no price'})`);
  // Lines changed by hand are kept as they are, but say when the batches now count differently
  for (const line of stored.filter((entry) => entry.changedBy && entry.key !== null)) {
    const now = suggested.find((entry) => entry.key === line.key);
    if (!now) differences.push(`${line.description} (changed by hand): ${goneReason(line.key).toLowerCase()}`);
    else if (now.quantity !== null && now.quantity !== line.quantity) differences.push(`${line.description} (changed by hand, kept at ${line.quantity}): the batches now have ${now.quantity}`);
  }
  return differences;
}
