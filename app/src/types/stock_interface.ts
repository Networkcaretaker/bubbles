import type { CreatedBy, Timestamp } from './shared_interface';
import type { ProductStatus, ProductUnit } from './product_interface';

// Inventory (James, 2026-12-13). A product (e.g. Oxi Blanco Gel) has no brand; what we buy is a brand of it in a pack,
// e.g. Bosque Verde 5 L bottle. Any brand counts towards the product's stock, so recipes and washing only see the
// product. Stock itself (per delivery, used oldest first) comes next.

// A brand and pack of a product. Stored in 'product-brands'.
export interface ProductBrand {
  id: string;
  productId: string;
  brand: string; // e.g. Bosque Verde
  pack: string; // How it comes, e.g. 5 L bottle, box of 40
  packSize: number; // How much of the product is in one pack, in `unit` (e.g. 5000 ml)
  unit: ProductUnit; // The product's unit when it was added
  barcode: string;
  status: ProductStatus; // Inactive: no longer bought, kept for its history
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}

// What a supplier charges for one pack of a brand, from a day on. Stored in 'supplier-prices'. A new price is a new
// record, so the old ones stay as the history; the latest date is the current price.
export interface SupplierPrice {
  id: string;
  supplierId: string;
  brandId: string;
  productId: string; // The brand's product, so a product's prices can be found
  price: number; // Per pack, without IVA
  date: string; // YYYY-MM-DD, from when
  note: string; // e.g. Offer until end of month
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
