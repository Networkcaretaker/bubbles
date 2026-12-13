import { createCrudHooks } from './createCrudHooks';
import { productBrandService, supplierPriceService } from '../services/stock_service';

// Brands and packs of products, and what suppliers charge for them (James, 2026-12-13). Small lists, loaded whole.
export const productBrandHooks = createCrudHooks('product-brands', productBrandService);
export const supplierPriceHooks = createCrudHooks('supplier-prices', supplierPriceService);
