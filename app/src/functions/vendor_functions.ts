import type {
  Vendor,
  VendorComingBack,
  VendorGoingOut,
  VendorPaymentMethod,
  VendorType,
} from '../types/vendor_interface';

// Labels for dropdowns, filters and badges

export const VENDOR_TYPE_OPTIONS: { value: VendorType; label: string }[] = [
  { value: 'carpet-cleaner', label: 'Carpet cleaner' },
  { value: 'dry-cleaner', label: 'Dry cleaner' },
  { value: 'alterations-repair', label: 'Alterations & repair' },
  { value: 'specialist-cleaner', label: 'Specialist cleaner' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'other', label: 'Other' },
];

export const GOING_OUT_OPTIONS: { value: VendorGoingOut; label: string }[] = [
  { value: 'vendor-collects', label: 'Vendor collects' },
  { value: 'we-deliver', label: 'We deliver' },
];

export const COMING_BACK_OPTIONS: { value: VendorComingBack; label: string }[] = [
  { value: 'vendor-delivers', label: 'Vendor delivers' },
  { value: 'we-collect', label: 'We collect' },
];

export const VENDOR_PAYMENT_OPTIONS: { value: VendorPaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'transfer', label: 'Bank transfer' },
];

const labelFrom = <T extends string>(options: { value: T; label: string }[], value?: T | null) =>
  options.find((option) => option.value === value)?.label ?? value ?? '';

export const vendorTypeLabel = (value?: VendorType) => labelFrom(VENDOR_TYPE_OPTIONS, value);
export const goingOutLabel = (value?: VendorGoingOut | null) => labelFrom(GOING_OUT_OPTIONS, value);
export const comingBackLabel = (value?: VendorComingBack | null) => labelFrom(COMING_BACK_OPTIONS, value);
export const vendorPaymentLabel = (value?: VendorPaymentMethod | null) => labelFrom(VENDOR_PAYMENT_OPTIONS, value);

// "Vendor collects · We collect · 5 days · Bank transfer", or '' when nothing is set
export function formatArrangements(vendor: Pick<Vendor, 'goingOut' | 'comingBack' | 'turnaroundDays' | 'paymentMethod'>): string {
  const parts = [goingOutLabel(vendor.goingOut), comingBackLabel(vendor.comingBack)];
  if (vendor.turnaroundDays) parts.push(`${vendor.turnaroundDays} day${vendor.turnaroundDays === 1 ? '' : 's'}`);
  parts.push(vendorPaymentLabel(vendor.paymentMethod));
  return parts.filter(Boolean).join(' · ');
}
