import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

// Fixed in code; add new types here when needed
export type ProductType = 'detergent' | 'softener' | 'bleach' | 'stain-remover' | 'waterproofing' | 'other';

export type ProductStatus = 'active' | 'inactive';

// How a product is measured (James, 2026-11-18). Add more here when needed.
export type ProductUnit = 'ml' | 'g' | 'capsules';

// An amount of a product, e.g. 10 ml or 1 capsule. In a wash recipe it's per load; in a process step it's what was
// actually used. Before 2026-11-18 `amount` was free text; the existing records were converted.
export interface ProductAmount {
  productId: string;
  amount: number | null; // Empty when not set
  unit: ProductUnit;
}

// Something used in washing, e.g. "Oxi Blanco Gel", without a brand (James, 2026-12-13). Stored in 'products'.
// Brands, suppliers and stock come with the inventory: any brand of a product counts towards it. Until 2026-12-13
// products had brand and supplier text; it was moved into a note.
export interface Product {
  id: string;
  name: string;
  type: ProductType;
  status: ProductStatus;
  unit?: ProductUnit; // Its usual unit, filled in when it's added to a recipe or a step (can be changed there)
  reorderLevel?: number | null; // In `unit`: stock at or under this shows as Low (James, 2026-12-13)
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
