import type { Quote, QuotePrice, QuoteStatus } from '../types/quote_interface';
import type { ExpectedItem } from '../types/work_order_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// Quotes (Phase 8e): labels, numbers and what applies when

export const QUOTE_STATUS_OPTIONS: Option<QuoteStatus>[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
];

export const QUOTE_STATUS_TONES: Record<QuoteStatus, BadgeTone> = { draft: 'muted', sent: 'brand', accepted: 'success', declined: 'danger' };

export const quoteStatusLabel = (status?: QuoteStatus) => labelFrom(QUOTE_STATUS_OPTIONS, status);

// QU-0012
export const quoteNumber = (quote: Pick<Quote, 'number'>) => (quote.number ? `QU-${String(quote.number).padStart(4, '0')}` : 'QU-?');

// What the quote is for: 'client' (all its jobs), 'job' (one Client Job), 'next' (the next work order started from it,
// one-off) or 'order' (one work order)
export type QuoteScope = 'client' | 'job' | 'next' | 'order';
export const quoteScope = (quote: Pick<Quote, 'clientJobId' | 'workOrderId' | 'oneOff'>): QuoteScope =>
  quote.workOrderId ? 'order' : quote.oneOff ? 'next' : quote.clientJobId ? 'job' : 'client';

// Today as "2026-11-20" (local date)
export const todayString = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

// Expired on this day (the last valid day still counts)
export const isExpired = (quote: Pick<Quote, 'validUntil'>, day = todayString()) => Boolean(quote.validUntil && quote.validUntil < day);

// Used for prices: Accepted and not expired on that day
export const quoteApplies = (quote: Pick<Quote, 'status' | 'validUntil'>, day = todayString()) => quote.status === 'accepted' && !isExpired(quote, day);

// A price row's key, so the same service + item + size + unit is only priced once
export const quotePriceKey = (price: Pick<QuotePrice, 'serviceId' | 'itemId' | 'size' | 'unit'>) => [price.serviceId, price.itemId ?? '', price.size ?? '', price.unit].join('|');

// The ids kept in step for delete protection
export const quoteIdsOf = (prices: QuotePrice[]) => ({
  serviceIds: [...new Set(prices.map((price) => price.serviceId))],
  itemIds: [...new Set(prices.map((price) => price.itemId).filter((id): id is string => Boolean(id)))],
});

// The quotes that price a work order on a day (Phase 8f): accepted and not expired, for its client and either all its
// jobs, its Client Job or the work order itself. Nearest first (work order → Client Job → client), newest first within
// each, so the first quote with a price for something wins.
export function applyingQuotes(quotes: Quote[], order: { id: string; clientId: string; clientJobId: string }, day = todayString()): Quote[] {
  const rank = (quote: Quote) => (quote.workOrderId ? 0 : quote.clientJobId ? 1 : 2);
  const covers = (quote: Quote) =>
    quote.clientId === order.clientId &&
    (quote.workOrderId ? quote.workOrderId === order.id : quote.oneOff ? false : quote.clientJobId ? quote.clientJobId === order.clientJobId : true);
  return quotes.filter((quote) => covers(quote) && quoteApplies(quote, day)).sort((a, b) => rank(a) - rank(b) || (b.number ?? 0) - (a.number ?? 0));
}

// The work order's fixed-price quote, if one applies: its charges become one "As quoted" line
export const fixedPriceQuote = (quotes: Quote[]) => quotes.find((quote) => quote.workOrderId && quote.fixedPrice !== null);

// The quotes a new work order for this Client Job can be started from (8g): applying today, for the client or this job,
// or one-off for its next work order. Newest first.
export const startableQuotes = (quotes: Quote[], clientId: string, clientJobId: string, day = todayString()) =>
  quotes
    .filter((quote) => quote.clientId === clientId && !quote.workOrderId && (!quote.clientJobId || quote.clientJobId === clientJobId) && quoteApplies(quote, day))
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0));

// What a quote says we'll receive: its item prices' expected quantities, one per item + size (an item priced for two
// services counts once: the larger quantity)
export function expectedFromQuote(quote: Pick<Quote, 'prices'>): ExpectedItem[] {
  const byKey = new Map<string, ExpectedItem>();
  for (const price of quote.prices) {
    if (!price.itemId || !price.expectedQuantity) continue;
    const key = `${price.itemId}|${price.size ?? ''}`;
    const existing = byKey.get(key);
    if (!existing || existing.quantity < price.expectedQuantity) byKey.set(key, { itemId: price.itemId, size: price.size, quantity: price.expectedQuantity });
  }
  return [...byKey.values()];
}

// What a quote offers, in a few words: "10% off · 3 prices · fixed €300.00"
export const quoteOffer = (quote: Pick<Quote, 'discountPercent' | 'prices' | 'fixedPrice'>, euro: (value: number) => string) =>
  [
    quote.fixedPrice !== null ? `fixed ${euro(quote.fixedPrice)}` : '',
    quote.discountPercent ? `${quote.discountPercent}% off` : '',
    quote.prices.length ? `${quote.prices.length} price${quote.prices.length === 1 ? '' : 's'}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
