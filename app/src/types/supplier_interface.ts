import type { Note } from './note_interface';
import type { Address, CreatedBy, Timestamp } from './shared_interface';
import type { VendorPaymentMethod } from './vendor_interface';

export type SupplierStatus = 'active' | 'inactive';

// How we usually get what we buy from them: we go to the shop (e.g. a supermarket), or they deliver
export type SupplierBuying = 'shop' | 'delivered';

// Where we buy products, e.g. Mercadona or an industrial chemicals company (James, 2026-12-13). Stored in
// 'suppliers'. Separate from vendors (who we send work to): no arrangements, services or outsourcing. People there
// are contacts linked by supplierId. Their prices (branded products, with a history) come with the stock.
// Until 2026-12-13 suppliers were vendors of type Supplier; they moved here with the same id.
export interface Supplier {
  id: string;
  name: string;
  status: SupplierStatus;
  taxId: string; // NIF / CIF, as on their invoices
  phone: string;
  email: string;
  website: string;
  address: Address;
  buying: SupplierBuying | null;
  paymentMethod: VendorPaymentMethod | null;
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
