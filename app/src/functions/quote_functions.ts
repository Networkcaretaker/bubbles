import type { Quote, QuotePrice, QuoteStatus } from '../types/quote_interface';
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

// What the quote is for: 'client' (all its jobs), 'job' (one Client Job) or 'order' (one work order)
export type QuoteScope = 'client' | 'job' | 'order';
export const quoteScope = (quote: Pick<Quote, 'clientJobId' | 'workOrderId'>): QuoteScope => (quote.workOrderId ? 'order' : quote.clientJobId ? 'job' : 'client');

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
