import type { ProductUnit } from '../types/product_interface';
import type { ProductBrand, SupplierPrice } from '../types/stock_interface';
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
