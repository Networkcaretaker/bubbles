import { orderBy } from 'firebase/firestore';
import { createCrudService } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Vendor } from '../types/vendor_interface';

const base = createCrudService<Vendor>('vendors', { label: 'vendor', sort: [orderBy('name')] });

export const vendorService = {
  ...base,

  // Refused while services use the vendor as their default (outsourcing records will be added in Phase 7)
  async remove(id: string): Promise<void> {
    const vendor = await base.getOne(id);
    await assertNotInUse(vendor.name, USED_BY.vendors, id, 'Choose another vendor on those services first, or set it to Inactive.');
    await base.remove(id);
  },
};
