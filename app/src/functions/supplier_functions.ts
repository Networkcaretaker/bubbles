import type { Supplier, SupplierBuying } from '../types/supplier_interface';
import { labelFrom } from './shared_functions';
import { vendorPaymentLabel } from './vendor_functions';

export const SUPPLIER_BUYING_OPTIONS: { value: SupplierBuying; label: string }[] = [
  { value: 'shop', label: 'We go to the shop' },
  { value: 'delivered', label: 'They deliver' },
];

export const supplierBuyingLabel = (value?: SupplierBuying | null) => labelFrom(SUPPLIER_BUYING_OPTIONS, value);

// "They deliver · Bank transfer", or '' when nothing is set
export const formatSupplierUsual = (supplier: Pick<Supplier, 'buying' | 'paymentMethod'>) =>
  [supplierBuyingLabel(supplier.buying), vendorPaymentLabel(supplier.paymentMethod)].filter(Boolean).join(' · ');

// A link that opens in the browser, adding https:// when it was typed without it
export const websiteHref = (website: string) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);
