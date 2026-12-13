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

// One brand on a delivery: how many packs came in, and what one cost (without IVA; null when not known, e.g. the
// supplier has no price for it yet)
export interface DeliveryLine {
  brandId: string;
  productId: string;
  packs: number;
  pricePerPack: number | null;
}

// Stock coming in from a supplier (James, 2026-12-13). Stored in 'stock-deliveries'. Each line is a lot of its own:
// washing uses the oldest lots first. Recorded in the admin app, or by staff in the laundry app (receivedBy).
export interface StockDelivery {
  id: string;
  date: string; // YYYY-MM-DD
  supplierId: string;
  reference: string; // Their invoice or delivery note
  note: string;
  lines: DeliveryLine[];
  productIds: string[]; // From the lines, kept up to date automatically so they can be searched
  brandIds: string[]; // Likewise
  receivedBy?: { staffId: string; name: string } | null; // Laundry app: who took it in
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}

// How many packs of a brand were on the shelf (part packs allowed, e.g. 2.5)
export interface CountLine {
  brandId: string;
  productId: string;
  packs: number;
}

// A stock take (James, 2026-12-13). Stored in 'stock-counts'. For each product counted, every brand of it is in the
// lines (0 when there was none), and its stock starts again from here: what was counted, plus deliveries after,
// minus what washing used after.
export interface StockCount {
  id: string;
  countedAt: string; // ISO date-time
  lines: CountLine[];
  productIds: string[]; // The products counted
  brandIds: string[];
  note: string;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}

// ---------- Shopping list (James, 2026-12-13) ----------

// On the list (still being put together, anyone can add), Ordered (the admin app has ordered it, or it's ready to be
// bought at the shop), Received (it came in or was bought: recorded as a delivery)
export type StockOrderStatus = 'list' | 'ordered' | 'received';

// The laundry collects it (e.g. from the supermarket), or the supplier delivers
export type StockOrderMethod = 'collect' | 'delivered';

// One pack on the list: how many, and the supplier's price when it was added (null when they have none)
export interface OrderLine {
  brandId: string;
  productId: string;
  packs: number;
  pricePerPack: number | null;
  addedBy?: { staffId: string; name: string } | null; // Laundry app: who asked for it
}

// The shopping list for one supplier: one open list ('list') per supplier, which becomes the order. Stored in
// 'stock-orders'. Receiving it records a delivery (deliveryId).
export interface StockOrder {
  id: string;
  supplierId: string;
  status: StockOrderStatus;
  method: StockOrderMethod;
  lines: OrderLine[];
  productIds: string[]; // From the lines, kept up to date automatically so they can be searched
  brandIds: string[];
  orderedAt: string | null; // ISO
  receivedAt: string | null; // ISO
  deliveryId: string | null;
  note: string;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
