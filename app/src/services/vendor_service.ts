import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, friendlyError, updatedFields } from './firebase/crud';
import { logRecord } from './activity_service';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { priceServiceIdsOf } from '../functions/outsourcing_functions';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Vendor } from '../types/vendor_interface';

const base = createCrudService<Vendor>('vendors', { label: 'vendor', sort: [orderBy('name')] });

export const vendorService = {
  ...base,

  // Keeps priceServiceIds in step with the prices (for searching, and so a priced service can't be deleted)
  create: (data: NewRecord<Vendor>) => base.create({ ...data, prices: data.prices ?? [], priceServiceIds: priceServiceIdsOf(data.prices) }),

  update: (id: string, changes: RecordChanges<Vendor>) =>
    base.update(id, changes.prices ? { ...changes, priceServiceIds: priceServiceIdsOf(changes.prices) } : changes),

  // Deletes the vendor and unlinks its contacts (contacts are kept), all in one go.
  // Refused while services use the vendor as their default, or outsourcing records point at it.
  async remove(id: string): Promise<void> {
    const vendor = await base.getOne(id);
    await assertNotInUse(vendor.name, USED_BY.vendors, id, 'Choose another vendor on those services first, or set it to Inactive.');
    try {
      const contacts = await getDocs(query(collection(db, 'contacts'), where('vendorId', '==', id)));
      const batch = writeBatch(db);
      contacts.docs.forEach((contact) => batch.update(contact.ref, { vendorId: null, role: null, ...updatedFields() }));
      batch.delete(doc(db, 'vendors', id));
      await batch.commit();
      logRecord('delete', 'vendors', 'vendor', id, vendor.name);
    } catch (error) {
      throw friendlyError('delete vendor', error);
    }
  },
};
