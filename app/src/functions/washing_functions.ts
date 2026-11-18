import type { ProductAmount, ProductType, ProductUnit } from '../types/product_interface';
import type { WashProgram } from '../types/wash_program_interface';
import type { ItemCategory } from '../types/item_interface';
import { labelFrom } from './shared_functions';

// Labels for dropdowns, filters and badges

export const PRODUCT_TYPE_OPTIONS: { value: ProductType; label: string }[] = [
  { value: 'detergent', label: 'Detergent' },
  { value: 'softener', label: 'Softener' },
  { value: 'bleach', label: 'Bleach' },
  { value: 'stain-remover', label: 'Stain remover' },
  { value: 'waterproofing', label: 'Waterproofing' },
  { value: 'other', label: 'Other' },
];

export const productTypeLabel = (value?: ProductType) => labelFrom(PRODUCT_TYPE_OPTIONS, value);

// ---------- Units and amounts ----------

export const PRODUCT_UNIT_OPTIONS: { value: ProductUnit; label: string }[] = [
  { value: 'ml', label: 'ml' },
  { value: 'g', label: 'g' },
  { value: 'capsules', label: 'capsules' },
];

export const DEFAULT_PRODUCT_UNIT: ProductUnit = 'ml';

export const productUnitLabel = (value?: ProductUnit) => labelFrom(PRODUCT_UNIT_OPTIONS, value);

// "10 ml", "1 capsule", "3 capsules", or '' when there's no amount
export function formatAmount(amount: number | null | undefined, unit: ProductUnit): string {
  if (amount === null || amount === undefined) return '';
  if (unit === 'capsules') return `${amount} ${amount === 1 ? 'capsule' : 'capsules'}`;
  return `${amount} ${unit}`;
}

// "Oxi Blanco 10 ml", or just the name when there's no amount
export const formatProductAmount = (entry: ProductAmount, productNames: Map<string, string>) =>
  [productNames.get(entry.productId) ?? 'Unknown product', formatAmount(entry.amount, entry.unit)].filter(Boolean).join(' ');

// A recipe's products in one line: "Oxi Blanco 10 ml · Detergent Capsules 1 capsule" (per load), or '' when it has none
export const formatRecipeProducts = (program: Pick<WashProgram, 'products'>, productNames: Map<string, string>) =>
  (program.products ?? []).map((entry) => formatProductAmount(entry, productNames)).join(' · ');

// A product line while it's being edited: the amount is text until it's saved
export interface AmountRow {
  productId: string;
  amount: string;
  unit: ProductUnit;
}

export const toAmountRows = (entries: ProductAmount[]): AmountRow[] =>
  entries.map((entry) => ({ productId: entry.productId, amount: entry.amount === null ? '' : String(entry.amount), unit: entry.unit }));

// Checks the rows and turns them back into amounts: every row needs a product, each product once, and the amount
// must be a number above 0 (or empty). Returns the amounts, or the message to show.
export function fromAmountRows(rows: AmountRow[], productNames: Map<string, string>): { entries: ProductAmount[] } | { error: string } {
  if (rows.some((row) => !row.productId)) return { error: 'Choose a product on every row, or remove the row' };
  const ids = rows.map((row) => row.productId);
  if (new Set(ids).size !== ids.length) return { error: 'Each product can only be listed once' };
  const entries: ProductAmount[] = [];
  for (const row of rows) {
    const text = row.amount.trim().replace(',', '.');
    const amount = text === '' ? null : Number(text);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      return { error: `The amount of ${productNames.get(row.productId) ?? 'a product'} must be a number above 0, or empty` };
    }
    entries.push({ productId: row.productId, amount, unit: row.unit });
  }
  return { entries };
}

// A recipe's per-load amounts for a wash of so many loads (rounded to 2 decimal places), for staff to confirm
export const amountsForLoads = (products: ProductAmount[], loads: number): ProductAmount[] =>
  products.map((entry) => ({ ...entry, amount: entry.amount === null ? null : Math.round(entry.amount * loads * 100) / 100 }));

// The ids of the products a recipe uses (Firestore can search a plain list, not a list of objects)
export const productIdsOf = (products: WashProgram['products'] = []) => [...new Set(products.map((entry) => entry.productId))];

// Which recipe each item category is already the default of, leaving out one recipe (the one being edited)
export function takenDefaults(programs: WashProgram[], exceptId?: string): Map<ItemCategory, WashProgram> {
  const taken = new Map<ItemCategory, WashProgram>();
  for (const program of programs) {
    if (program.id === exceptId) continue;
    for (const category of program.defaultFor ?? []) taken.set(category, program);
  }
  return taken;
}

// Wash recipes that use this product
export const programsUsingProduct = (programs: WashProgram[], productId: string) =>
  programs.filter((program) => program.products?.some((entry) => entry.productId === productId));
