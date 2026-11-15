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

// "60°C · 1000 rpm · about 55 min", or '' when nothing is set
export function formatWashSettings(program: Pick<WashProgram, 'temperature' | 'spin' | 'minutes'>): string {
  const parts: string[] = [];
  if (program.temperature !== null && program.temperature !== undefined) parts.push(`${program.temperature}°C`);
  if (program.spin) parts.push(`${program.spin} rpm`);
  if (program.minutes) parts.push(`about ${program.minutes} min`);
  return parts.join(' · ');
}

// The ids of the products a program uses (Firestore can search a plain list, not a list of objects)
export const productIdsOf = (products: WashProgram['products'] = []) => [...new Set(products.map((entry) => entry.productId))];

// Which program each item category is already the default of, leaving out one program (the one being edited)
export function takenDefaults(programs: WashProgram[], exceptId?: string): Map<ItemCategory, WashProgram> {
  const taken = new Map<ItemCategory, WashProgram>();
  for (const program of programs) {
    if (program.id === exceptId) continue;
    for (const category of program.defaultFor ?? []) taken.set(category, program);
  }
  return taken;
}

// Wash programs that use this product
export const programsUsingProduct = (programs: WashProgram[], productId: string) =>
  programs.filter((program) => program.products?.some((entry) => entry.productId === productId));
