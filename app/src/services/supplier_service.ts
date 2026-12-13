import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, friendlyError, updatedFields } from './firebase/crud';
import { logRecord } from './activity_service';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Supplier } from '../types/supplier_interface';

const base = createCrudService<Supplier>('suppliers', { label: 'supplier', sort: [orderBy('name')] });

export const supplierService = {
  ...base,

  // Deletes the supplier and unlinks its contacts (contacts are kept), all in one go
  async remove(id: string): Promise<void> {
    const supplier = await base.getOne(id);
    await assertNotInUse(supplier.name, USED_BY.suppliers ?? [], id, 'Set it to Inactive instead to keep its history.');
    try {
      const contacts = await getDocs(query(collection(db, 'contacts'), where('supplierId', '==', id)));
      const batch = writeBatch(db);
      contacts.docs.forEach((contact) => batch.update(contact.ref, { supplierId: null, role: null, ...updatedFields() }));
      batch.delete(doc(db, 'suppliers', id));
      await batch.commit();
      logRecord('delete', 'suppliers', 'supplier', id, supplier.name);
    } catch (error) {
      throw friendlyError('delete supplier', error);
    }
  },
};
