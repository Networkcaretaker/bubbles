import type { ProductType } from '../types/product_interface';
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

// A recipe's products in one line: "Bio detergent 50 ml · Softener 30 ml", or '' when it has none
export const formatRecipeProducts = (program: Pick<WashProgram, 'products'>, productNames: Map<string, string>) =>
  (program.products ?? []).map((entry) => `${productNames.get(entry.productId) ?? 'Unknown product'}${entry.amount ? ` ${entry.amount}` : ''}`).join(' · ');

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
