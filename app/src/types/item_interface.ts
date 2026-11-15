import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';

export type ItemCategory =
  | 'bed-linen'
  | 'bedding'
  | 'clothing'
  | 'towel'
  | 'dining'
  | 'service';

export type ItemSize =
  | 'standard'
  | 'single'
  | 'double'
  | 'queen'
  | 'king'
  | 'superking'
  | 'emperor'
  | 'small'
  | 'medium'
  | 'large'
  | 'xl'
  | 'xxl';

export type ItemStatus = 'active' | 'inactive';

// How the item is usually dried. 'none' = not dried here (e.g. dry cleaned or sent out).
export type ItemDrying = 'tumble' | 'hang' | 'none';

export interface ItemSizePrice {
  size: ItemSize;
  price: number;
}

// What one service costs for this item, e.g. Pillow → Hand Ironing → €5 (Large €8).
// The price for a size is: its size price, else `price`, else the service's default for this unit.
export interface ItemServicePrice {
  serviceId: string;
  unit: PricingUnit;
  price?: number | null; // Applies to every size unless a size has its own price
  sizePrices?: ItemSizePrice[];
}

// A type of thing that gets laundered, e.g. "Pillow" or "Bath Towel". Stored in 'items'.
export interface CatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  status: ItemStatus;
  sizes: ItemSize[];
  prices: ItemServicePrice[];
  serviceIds?: string[]; // The services in `prices`, kept up to date automatically so they can be searched
  // Default process: the services it usually gets, in the order they happen, e.g. Wash & Dry → Roller Ironing.
  // Batches fill in their services from these. Not set on items added before 2026-11-15.
  defaultServiceIds?: string[];
  drying?: ItemDrying;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
