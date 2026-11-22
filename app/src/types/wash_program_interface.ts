import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';
import type { ItemCategory } from './item_interface';
import type { ProductAmount } from './product_interface';

export type WashProgramStatus = 'active' | 'inactive';

// A product in a wash recipe, with its amount per load, e.g. 10 ml
export type WashProgramProduct = ProductAmount;

// A wash recipe: which products to use and how much, e.g. "White linen". Shown in the app as "Wash recipes";
// stored in 'wash-programs' (its original name). The machine settings (temperature, spin, minutes) live on each
// machine's own programs instead (James, 2026-11-17), so they're only kept in one place.
export interface WashProgram {
  id: string;
  name: string;
  status: WashProgramStatus;
  products: WashProgramProduct[];
  productIds?: string[]; // The products in `products`, kept up to date automatically so they can be searched
  defaultFor: ItemCategory[]; // Item categories this is the default recipe for (one recipe per category)
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
