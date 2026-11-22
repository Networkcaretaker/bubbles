import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, friendlyError, updatedFields } from './firebase/crud';
import { logActivity } from './activity_service';
import type { InvoicingSettings } from '../types/invoice_interface';

// App-wide settings, one document each in 'settings' (e.g. settings/invoicing)
const invoicingRef = doc(db, 'settings', 'invoicing');

export const EMPTY_INVOICING: InvoicingSettings = { legalName: '', tradeName: '', taxId: '', address: {}, email: '', phone: '', iban: '', footer: '' };

export const settingsService = {
  // The laundry's invoice details (empty until saved in Settings → Invoicing)
  async getInvoicing(): Promise<InvoicingSettings> {
    try {
      const snap = await getDoc(invoicingRef);
      return { ...EMPTY_INVOICING, ...(snap.exists() ? (snap.data() as Partial<InvoicingSettings>) : {}) };
    } catch (error) {
      throw friendlyError('load the invoice details', error);
    }
  },

  // Saved as typed (trimmed; tax number and IBAN in capitals). Only new invoices use them: issued ones keep their copy.
  async saveInvoicing(values: InvoicingSettings): Promise<InvoicingSettings> {
    if (!values.legalName.trim()) throw new AppError('Enter the legal name invoices are issued in.', 'invalid');
    const clean: InvoicingSettings = {
      legalName: values.legalName.trim(),
      tradeName: values.tradeName.trim(),
      taxId: values.taxId.trim().toUpperCase().replace(/\s+/g, ''),
      address: values.address,
      email: values.email.trim(),
      phone: values.phone.trim(),
      iban: values.iban.trim().toUpperCase(),
      footer: values.footer.trim(),
    };
    try {
      await setDoc(invoicingRef, { ...clean, updatedAt: new Date().toISOString(), updatedBy: updatedFields().updatedBy ?? null });
    } catch (error) {
      throw friendlyError('save the invoice details', error);
    }
    logActivity({ action: 'other', detail: 'Changed the invoicing settings' });
    return clean;
  },
};
