import type { Product, ProductUnit } from '../types/product_interface';
import type { ProcessStep } from '../types/process_step_interface';
import type { ProductBrand, StockCount, StockDelivery, StockOrder, StockOrderMethod, SupplierPrice } from '../types/stock_interface';
import { formatEuro } from './catalog_functions';
import { formatAmount } from './washing_functions';

// "Bosque Verde · 5 L bottle"
export const brandLabel = (brand: Pick<ProductBrand, 'brand' | 'pack'>) => [brand.brand, brand.pack].filter(Boolean).join(' · ');

// "5 L bottle (5000 ml)"
export const packLabel = (brand: Pick<ProductBrand, 'pack' | 'packSize' | 'unit'>) =>
  `${brand.pack || 'Pack'} (${formatAmount(brand.packSize, brand.unit)})`;

// What the product costs per litre, kilo or capsule at this pack price, to compare brands and suppliers:
// "€2.50 per L", "€0.21 per capsule", or '' when the pack size isn't known
export function costPerUnit(price: number, packSize: number, unit: ProductUnit): string {
  if (!(packSize > 0)) return '';
  if (unit === 'ml') return `${formatEuro((price / packSize) * 1000)} per L`;
  if (unit === 'g') return `${formatEuro((price / packSize) * 1000)} per kg`;
  return `${formatEuro(price / packSize)} per capsule`;
}

// Newest first: by date, then by when it was entered
export const byNewest = (a: SupplierPrice, b: SupplierPrice) =>
  b.date.localeCompare(a.date) || (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? '');

// Each supplier's current price for each brand (its latest), newest first
export function currentPrices(prices: SupplierPrice[]): SupplierPrice[] {
  const seen = new Set<string>();
  return [...prices].sort(byNewest).filter((price) => {
    const key = `${price.supplierId}|${price.brandId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The prices before the current one, for one supplier and brand, newest first
export const priceHistory = (prices: SupplierPrice[], supplierId: string, brandId: string) =>
  prices.filter((price) => price.supplierId === supplierId && price.brandId === brandId).sort(byNewest);

// "+€0.50 (+4%)" from the previous price, or '' when there's none or no change
export function priceChange(current: number, previous: number | undefined): string {
  if (previous === undefined || previous === current) return '';
  const diff = current - previous;
  const percent = previous > 0 ? ` (${diff > 0 ? '+' : ''}${Math.round((diff / previous) * 100)}%)` : '';
  return `${diff > 0 ? '+' : '−'}${formatEuro(Math.abs(diff))}${percent}`;
}

// ---------- Stock (James, 2026-12-13) ----------
// Worked out, never stored: the last stock take, plus deliveries after it, minus what washing used after it (from the
// process steps). With no stock take yet, it starts at the first delivery. Usage comes off the oldest lot first, as
// in the laundry, so what's left shows which brands and deliveries are still on the shelf.

// "23.5 L", "750 ml", "2 kg", "40 capsules"
export function formatStock(amount: number, unit: ProductUnit): string {
  const round = (value: number) => Math.round(value * 10) / 10;
  if (unit === 'ml') return Math.abs(amount) >= 1000 ? `${round(amount / 1000)} L` : `${Math.round(amount)} ml`;
  if (unit === 'g') return Math.abs(amount) >= 1000 ? `${round(amount / 1000)} kg` : `${Math.round(amount)} g`;
  const whole = Math.round(amount);
  return `${whole} ${whole === 1 ? 'capsule' : 'capsules'}`;
}

// A lot on the shelf: what a stock take counted of a brand, or one line of a delivery
export interface StockLot {
  source: 'count' | 'delivery';
  recordId: string;
  brandId: string;
  date: string; // YYYY-MM-DD
  supplierId?: string;
  amount: number; // When it was counted or came in, in the product's unit
  left: number; // After usage, oldest first
  costPerUnit: number | null; // € per ml, g or capsule, when known
}

export interface ProductStock {
  tracked: boolean; // false until the product has a stock take or a delivery
  unit: ProductUnit;
  startedAt: string | null; // ISO: the last stock take, or the first delivery
  lastCount: StockCount | null;
  lots: StockLot[]; // Oldest first; the ones with something left are what's on the shelf
  used: number; // Since startedAt
  washes: number; // Steps that used it since startedAt
  skipped: ProcessStep[]; // Steps since startedAt that can't be counted: no amount, or a different unit
  total: number; // Can go below 0 when more was used than recorded: time for a stock take
  value: number | null; // € of what's left, when the prices are known
  perDay: number; // Average use per day over the last 30 days (or since startedAt)
  daysLeft: number | null;
  low: boolean;
}

// A day's start in local time, as ISO
const dayStart = (date: string) => new Date(`${date}T00:00:00`).toISOString();

// Is this delivery after the stock take? By day; on the same day, by when it was entered
function deliveredAfter(delivery: StockDelivery, count: StockCount): boolean {
  const countDay = localDate(count.countedAt);
  if (delivery.date !== countDay) return delivery.date > countDay;
  return (delivery.timestamp?.createdAt ?? '') > count.countedAt;
}

export const localDate = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// The stock take that applies to a product now: the latest one that counted it
export function lastCountOf(productId: string, counts: StockCount[]): StockCount | null {
  return counts.filter((count) => count.productIds.includes(productId)).sort((a, b) => b.countedAt.localeCompare(a.countedAt))[0] ?? null;
}

// When a product's stock starts: its last stock take, or its first delivery (ISO), or null when it has neither
export function stockStart(productId: string, counts: StockCount[], deliveries: StockDelivery[]): string | null {
  const count = lastCountOf(productId, counts);
  if (count) return count.countedAt;
  const first = deliveries.filter((delivery) => delivery.productIds.includes(productId)).map((delivery) => delivery.date).sort()[0];
  return first ? dayStart(first) : null;
}

export function productStock(
  product: Product,
  brands: ProductBrand[],
  counts: StockCount[],
  deliveries: StockDelivery[],
  steps: ProcessStep[],
  now = new Date(),
): ProductStock {
  const unit = product.unit ?? 'ml';
  const brandById = new Map(brands.filter((brand) => brand.productId === product.id).map((brand) => [brand.id, brand]));
  const size = (brandId: string) => brandById.get(brandId)?.packSize ?? 0;
  const mine = deliveries.filter((delivery) => delivery.productIds.includes(product.id));
  const lastCount = lastCountOf(product.id, counts);
  const startedAt = stockStart(product.id, counts, deliveries);
  const empty: ProductStock = { tracked: false, unit, startedAt: null, lastCount: null, lots: [], used: 0, washes: 0, skipped: [], total: 0, value: null, perDay: 0, daysLeft: null, low: false };
  if (!startedAt) return empty;

  // The latest price paid for a brand, per unit, up to a day (for the value of what a stock take counted)
  const lastPaid = (brandId: string, upTo: string) => {
    const line = mine
      .filter((delivery) => delivery.date <= upTo)
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((delivery) => delivery.lines)
      .find((entry) => entry.brandId === brandId && entry.pricePerPack !== null);
    return line && size(brandId) > 0 ? (line.pricePerPack as number) / size(brandId) : null;
  };
  const lastDelivered = (brandId: string, upTo: string) =>
    mine.filter((delivery) => delivery.date <= upTo && delivery.brandIds.includes(brandId)).map((delivery) => delivery.date).sort().pop() ?? '';

  const lots: StockLot[] = [];
  if (lastCount) {
    const countDay = localDate(lastCount.countedAt);
    // What was counted, oldest delivered brand first (usage takes from it first)
    lastCount.lines
      .filter((line) => line.productId === product.id && line.packs > 0)
      .map((line) => ({ line, delivered: lastDelivered(line.brandId, countDay) }))
      .sort((a, b) => a.delivered.localeCompare(b.delivered))
      .forEach(({ line }) => {
        const amount = line.packs * size(line.brandId);
        lots.push({ source: 'count', recordId: lastCount.id, brandId: line.brandId, date: countDay, amount, left: amount, costPerUnit: lastPaid(line.brandId, countDay) });
      });
  }
  mine
    .filter((delivery) => !lastCount || deliveredAfter(delivery, lastCount))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.timestamp?.createdAt ?? '').localeCompare(b.timestamp?.createdAt ?? ''))
    .forEach((delivery) =>
      delivery.lines
        .filter((line) => line.productId === product.id && line.packs > 0)
        .forEach((line) => {
          const amount = line.packs * size(line.brandId);
          const costPerUnit = line.pricePerPack !== null && size(line.brandId) > 0 ? line.pricePerPack / size(line.brandId) : null;
          lots.push({ source: 'delivery', recordId: delivery.id, brandId: line.brandId, date: delivery.date, supplierId: delivery.supplierId, amount, left: amount, costPerUnit });
        }),
    );

  // What washing used since the start
  const since = steps.filter((step) => step.startedAt > startedAt && step.productIds?.includes(product.id));
  let used = 0;
  let washes = 0;
  const skipped: ProcessStep[] = [];
  const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString();
  let usedMonth = 0;
  for (const step of since) {
    const entries = step.products.filter((entry) => entry.productId === product.id);
    const counted = entries.filter((entry) => entry.unit === unit && (entry.amount ?? 0) > 0);
    if (counted.length < entries.length) skipped.push(step);
    const amount = counted.reduce((sum, entry) => sum + (entry.amount as number), 0);
    if (amount > 0) washes += 1;
    used += amount;
    if (step.startedAt >= monthAgo) usedMonth += amount;
  }

  // Oldest first
  let toTake = used;
  for (const lot of lots) {
    const take = Math.min(lot.left, toTake);
    lot.left -= take;
    toTake -= take;
  }
  const total = lots.reduce((sum, lot) => sum + lot.left, 0) - toTake;
  const valued = lots.filter((lot) => lot.left > 0);
  const value = valued.length && valued.every((lot) => lot.costPerUnit !== null) ? valued.reduce((sum, lot) => sum + lot.left * (lot.costPerUnit as number), 0) : null;
  const days = Math.max(1, Math.min(30, (now.getTime() - new Date(startedAt).getTime()) / 86400000));
  const perDay = usedMonth / days;
  const reorder = product.reorderLevel ?? null;
  return {
    tracked: true,
    unit,
    startedAt,
    lastCount,
    lots,
    used,
    washes,
    skipped,
    total,
    value,
    perDay,
    daysLeft: perDay > 0 ? Math.max(0, Math.floor(total / perDay)) : null,
    low: reorder !== null && total <= reorder,
  };
}

// What's left of each brand and pack: "5 L bottle (Bosque Verde) 3.5 L · 2 L bottle (Eroski) 20 L"
export function leftByBrand(stock: ProductStock, brands: ProductBrand[]): { brandId: string; name: string; left: number }[] {
  const totals = new Map<string, number>();
  stock.lots.filter((lot) => lot.left > 0).forEach((lot) => totals.set(lot.brandId, (totals.get(lot.brandId) ?? 0) + lot.left));
  return [...totals].map(([brandId, left]) => {
    const brand = brands.find((entry) => entry.id === brandId);
    // The pack, then its brand: a product can have several packs of one brand
    return { brandId, name: brand ? (brand.pack ? `${brand.pack} (${brand.brand})` : brand.brand) : 'Deleted brand', left };
  });
}

// Delivery and stock take lines: keep the id lists in step
export const lineIds = (lines: { productId: string; brandId: string }[]) => ({
  productIds: [...new Set(lines.map((line) => line.productId))],
  brandIds: [...new Set(lines.map((line) => line.brandId))],
});

// ---------- Shopping list (James, 2026-12-13) ----------

export const STOCK_ORDER_METHOD_OPTIONS: { value: StockOrderMethod; label: string }[] = [
  { value: 'collect', label: 'We collect' },
  { value: 'delivered', label: 'They deliver' },
];
export const stockOrderMethodLabel = (method: StockOrderMethod) => (method === 'collect' ? 'We collect' : 'They deliver');

// "On the list", "Ordered" (or "To collect" when we collect), "Received" (or "Bought")
export function stockOrderStatusLabel(order: Pick<StockOrder, 'status' | 'method'>): string {
  if (order.status === 'list') return 'On the list';
  if (order.status === 'ordered') return order.method === 'collect' ? 'To collect' : 'Ordered';
  return order.method === 'collect' ? 'Bought' : 'Received';
}

// The list's cost, from the prices on its lines (lines without a price are left out)
export const orderTotal = (order: Pick<StockOrder, 'lines'>) => order.lines.reduce((sum, line) => sum + (line.pricePerPack ?? 0) * line.packs, 0);

// Packs to get a product back over its reorder level (at least 1)
export function suggestedPacks(stock: ProductStock | undefined, reorderLevel: number | null | undefined, packSize: number): number {
  if (!stock?.tracked || reorderLevel == null || !(packSize > 0)) return 1;
  return Math.max(1, Math.floor((reorderLevel - stock.total) / packSize) + 1);
}

// Adding to a shopping list, supplier first (James, 2026-12-13: whoever shops may only go to one shop, so the list
// is built from what that shop sells). The suppliers with a current price for one of the product's packs, with
// their best price per unit, cheapest first. Empty when none has a price yet (then any supplier can be chosen).
export function suppliersSelling(packs: ProductBrand[], prices: SupplierPrice[]): { supplierId: string; perUnit: number }[] {
  const best = new Map<string, number>();
  for (const price of currentPrices(prices)) {
    const pack = packs.find((entry) => entry.id === price.brandId);
    if (!pack || !(pack.packSize > 0)) continue;
    const perUnit = price.price / pack.packSize;
    if (perUnit < (best.get(price.supplierId) ?? Infinity)) best.set(price.supplierId, perUnit);
  }
  return [...best].map(([supplierId, perUnit]) => ({ supplierId, perUnit })).sort((a, b) => a.perUnit - b.perUnit);
}

// The packs a supplier sells, with their price, cheapest per unit first. A supplier with no prices for the product
// gets all of its packs, without a price.
export function packsFromSupplier(packs: ProductBrand[], prices: SupplierPrice[], supplierId: string): { pack: ProductBrand; price: number | null }[] {
  const theirs = currentPrices(prices).filter((price) => price.supplierId === supplierId);
  const priced = packs
    .map((pack) => ({ pack, price: theirs.find((price) => price.brandId === pack.id)?.price ?? null }))
    .filter((entry) => entry.price !== null);
  if (!priced.length) return packs.map((pack) => ({ pack, price: null }));
  const perUnit = (entry: { pack: ProductBrand; price: number | null }) => (entry.pack.packSize > 0 ? (entry.price as number) / entry.pack.packSize : Infinity);
  return priced.sort((a, b) => perUnit(a) - perUnit(b));
}
