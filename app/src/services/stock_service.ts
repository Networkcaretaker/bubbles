import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { ProductBrand, SupplierPrice } from '../types/stock_interface';

// Brands and packs of products (James, 2026-12-13)
const brandBase = createCrudService<ProductBrand>('product-brands', { label: 'brand', sort: [orderBy('brand')] });

function checkedBrand<T extends Partial<ProductBrand>>(data: T): T {
  if (data.brand !== undefined && !data.brand.trim()) throw new AppError('Enter the brand, e.g. Bosque Verde.', 'invalid-argument');
  if (data.packSize !== undefined && !(data.packSize > 0)) throw new AppError('Enter how much is in one pack, above 0.', 'invalid-argument');
  return data;
}

export const productBrandService = {
  ...brandBase,
  create: (data: NewRecord<ProductBrand>) => brandBase.create(checkedBrand(data)),
  update: (id: string, changes: RecordChanges<ProductBrand>) => brandBase.update(id, checkedBrand(changes)),
  async remove(id: string): Promise<void> {
    const brand = await brandBase.getOne(id);
    await assertNotInUse(brand.brand, USED_BY['product-brands'], id, 'Set it to Inactive instead to keep its prices.');
    return brandBase.remove(id);
  },
};

// Supplier prices, with their history (James, 2026-12-13)
const priceBase = createCrudService<SupplierPrice>('supplier-prices', { label: 'price', sort: [orderBy('date', 'desc')] });

function checkedPrice<T extends Partial<SupplierPrice>>(data: T): T {
  if (data.price !== undefined && !(Number.isFinite(data.price) && data.price >= 0)) throw new AppError('Enter a price, e.g. 12.50.', 'invalid-argument');
  if (data.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new AppError('Choose the day the price is from.', 'invalid-argument');
  return data;
}

export const supplierPriceService = {
  ...priceBase,
  create: (data: NewRecord<SupplierPrice>) => priceBase.create(checkedPrice(data)),
  update: (id: string, changes: RecordChanges<SupplierPrice>) => priceBase.update(id, checkedPrice(changes)),
};
