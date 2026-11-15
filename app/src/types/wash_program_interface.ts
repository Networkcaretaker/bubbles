import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';
import type { ItemCategory } from './item_interface';

export type WashProgramStatus = 'active' | 'inactive';

// A product used in a wash program, with an optional amount, e.g. "50 ml per load"
export interface WashProgramProduct {
  productId: string;
  amount: string;
}

// Our washing recipe, e.g. "White linen 60°". Stored in 'wash-programs'.
// Not tied to a machine: at each wash step the operator picks the machine, its own program, and this recipe.
export interface WashProgram {
  id: string;
  name: string;
  status: WashProgramStatus;
  temperature: number | null; // °C
  cycle: string; // e.g. "Cotton, heavy soil"
  spin: number | null; // rpm
  minutes: number | null; // Approx duration
  products: WashProgramProduct[];
  productIds?: string[]; // The products in `products`, kept up to date automatically so they can be searched
  defaultFor: ItemCategory[]; // Item categories this is the default program for (one program per category)
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
