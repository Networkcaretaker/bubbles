import { orderBy } from 'firebase/firestore';
import { createCrudService } from './firebase/crud';
import type { Vendor } from '../types/vendor_interface';

// Nothing points at a vendor yet. When services (default vendor) and outsourcing records do,
// add 'vendors' to USED_BY in relationships.ts and check it in remove(), like services do.
export const vendorService = createCrudService<Vendor>('vendors', { label: 'vendor', sort: [orderBy('name')] });
