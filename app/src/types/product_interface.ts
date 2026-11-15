import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

// Fixed in code; add new types here when needed
export type ProductType = 'detergent' | 'softener' | 'bleach' | 'stain-remover' | 'waterproofing' | 'other';

export type ProductStatus = 'active' | 'inactive';

// Something used in washing, e.g. "Bio detergent". Stored in 'products'.
// Just a list for now; stock and reordering come later.
export interface Product {
  id: string;
  name: string;
  type: ProductType;
  status: ProductStatus;
  brand: string;
  supplier: string;
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
