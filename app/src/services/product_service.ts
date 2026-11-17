import { orderBy } from 'firebase/firestore';
import { createCrudService } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Product } from '../types/product_interface';

const base = createCrudService<Product>('products', { label: 'product', sort: [orderBy('name')] });

export const productService = {
  ...base,

  // Refused while wash recipes or process steps use the product
  async remove(id: string): Promise<void> {
    const product = await base.getOne(id);
    await assertNotInUse(product.name, USED_BY.products, id, 'Remove it from those first, or set it to Inactive.');
    await base.remove(id);
  },
};
