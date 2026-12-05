import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';

export type ItemCategory =
  | 'bed-linen'
  | 'bedding'
  | 'towel'
  | 'clothing'
  | 'dining'
  | 'service'
  | 'delicates'
  | 'accessories'
  | 'uniforms'
  | 'sport'
  | 'workwear'
  | 'wetwear'
  | 'soft-furnishings'
  | 'home-upholstery'
  | 'boat-upholstery'
  | 'carpets'
  | 'other';

export type ItemSize =
  | 'standard'
  | 'single'
  | 'double'
  | 'queen'
  | 'king'
  | 'superking'
  | 'emperor'
  | 'xs'
  | 'small'
  | 'medium'
  | 'large'
  | 'xl'
  | 'xxl'
  | 'xxxl';

export type ItemStatus = 'active' | 'inactive';

// How the item is usually dried. 'none' = not dried here (e.g. dry cleaned or sent out).
export type ItemDrying = 'tumble' | 'hang' | 'none';

export interface ItemSizePrice {
  size: ItemSize;
  price: number;
}

// One service for this item and how it's charged, e.g. Pillow → Hand Ironing → per item €5 (Large €8).
// The unit says how: per item = charged on each item; per load / per kg = washed in the load and charged on the batch.
// The same service can be listed with two units (e.g. Wash & Dry per load and per item); only one can be usual.
// The price for a size is: its size price, else `price`, else the service's default for this unit.
// `usual` rows, in list order, are the item's default process: batches fill in their services from them
// (Phase 8a, 2026-11-20; before, a separate `defaultServiceIds` list could disagree with the prices).
export interface ItemServicePrice {
  serviceId: string;
  unit: PricingUnit;
  price?: number | null; // Applies to every size unless a size has its own price
  sizePrices?: ItemSizePrice[];
  usual?: boolean;
}

// A type of thing that gets laundered, e.g. "Pillow" or "Bath Towel". Stored in 'items'.
export interface CatalogItem {
  id: string;
  name: string;
  reference?: string | null; // The laundry's own short code (James, 2026-12-05): for people to read, e.g. to tell apart items with the same name and different prices. Not used by the app
  category: ItemCategory;
  status: ItemStatus;
  sizes: ItemSize[];
  prices: ItemServicePrice[]; // "Services for this item", in the order they happen
  serviceIds?: string[]; // The services in `prices`, kept up to date automatically so they can be searched
  drying?: ItemDrying;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
