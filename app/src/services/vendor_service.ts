import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, friendlyError } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Vendor } from '../types/vendor_interface';

const base = createCrudService<Vendor>('vendors', { label: 'vendor', sort: [orderBy('name')] });

export const vendorService = {
  ...base,

  // Deletes the vendor and unlinks its contacts (contacts are kept), all in one go.
  // Refused while services use the vendor as their default (outsourcing records will be added in Phase 7).
  async remove(id: string): Promise<void> {
    const vendor = await base.getOne(id);
    await assertNotInUse(vendor.name, USED_BY.vendors, id, 'Choose another vendor on those services first, or set it to Inactive.');
    try {
      const contacts = await getDocs(query(collection(db, 'contacts'), where('vendorId', '==', id)));
      const batch = writeBatch(db);
      contacts.docs.forEach((contact) => batch.update(contact.ref, { vendorId: null, role: null }));
      batch.delete(doc(db, 'vendors', id));
      await batch.commit();
    } catch (error) {
      throw friendlyError('delete vendor', error);
    }
  },
};
