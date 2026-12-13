import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService, listWhere } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { OrderLine, ProductBrand, StockCount, StockDelivery, StockOrder, StockOrderMethod, SupplierPrice } from '../types/stock_interface';
import { lineIds } from '../functions/stock_functions';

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

// Deliveries and stock takes (James, 2026-12-13); their id lists are kept in step with the lines
const deliveryBase = createCrudService<StockDelivery>('stock-deliveries', { label: 'delivery', sort: [orderBy('date', 'desc')] });

function checkedLines<T extends { lines?: { packs: number }[] }>(data: T, what: string): T {
  if (data.lines !== undefined && !data.lines.some((line) => line.packs > 0)) throw new AppError(`Add at least one brand to the ${what}.`, 'invalid-argument');
  if (data.lines?.some((line) => !(line.packs >= 0))) throw new AppError('Packs must be 0 or more.', 'invalid-argument');
  return data.lines ? { ...data, ...lineIds(data.lines as unknown as { productId: string; brandId: string }[]) } : data;
}

export const deliveryService = {
  ...deliveryBase,
  create: (data: Omit<NewRecord<StockDelivery>, 'productIds' | 'brandIds'>) =>
    deliveryBase.create(checkedLines({ ...data, productIds: [], brandIds: [] }, 'delivery')),
  update: (id: string, changes: RecordChanges<StockDelivery>) => deliveryBase.update(id, checkedLines(changes, 'delivery')),
};

const countBase = createCrudService<StockCount>('stock-counts', { label: 'stock take', sort: [orderBy('countedAt', 'desc')] });

export const stockCountService = {
  ...countBase,
  // Every brand of each counted product is in the lines (0 when none), so only products need checking
  create: (data: Omit<NewRecord<StockCount>, 'brandIds'>) => {
    if (!data.productIds.length) throw new AppError('Count at least one product.', 'invalid-argument');
    return countBase.create({ ...data, brandIds: [...new Set(data.lines.map((line) => line.brandId))] });
  },
};

// Shopping lists (James, 2026-12-13): one open list per supplier, which becomes the order
const orderBase = createCrudService<StockOrder>('stock-orders', { label: 'shopping list', sort: [orderBy('timestamp.createdAt', 'desc')] });

const withLineIds = <T extends Partial<StockOrder>>(data: T): T => (data.lines ? { ...data, ...lineIds(data.lines) } : data);

export const stockOrderService = {
  ...orderBase,
  update: (id: string, changes: RecordChanges<StockOrder>) => orderBase.update(id, withLineIds(changes)),

  // Adds packs to the supplier's open list (or starts one, collected or delivered as the supplier usually is). The
  // same pack already on it gets the packs added.
  async addToList(supplierId: string, line: OrderLine, method: StockOrderMethod): Promise<StockOrder> {
    if (!(line.packs > 0)) throw new AppError('Choose at least one pack.', 'invalid-argument');
    const open = (await listWhere<StockOrder>('stock-orders', 'supplierId', supplierId, 'load the shopping list')).find((order) => order.status === 'list');
    if (!open) {
      return orderBase.create(withLineIds({ supplierId, status: 'list', method, lines: [line], productIds: [], brandIds: [], orderedAt: null, receivedAt: null, deliveryId: null, note: '' }));
    }
    const existing = open.lines.find((entry) => entry.brandId === line.brandId);
    const lines = existing
      ? open.lines.map((entry) => (entry === existing ? { ...entry, packs: entry.packs + line.packs, pricePerPack: line.pricePerPack ?? entry.pricePerPack } : entry))
      : [...open.lines, line];
    return orderBase.update(open.id, withLineIds({ lines }));
  },
};
