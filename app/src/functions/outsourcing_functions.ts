import type { Outsourcing, OutsourcingStatus } from '../types/outsourcing_interface';
import type { Batch } from '../types/batch_interface';
import type { CatalogItem } from '../types/item_interface';
import { itemLineLabel } from './batch_functions';
import type { PricingUnit, Service } from '../types/service_interface';
import type { Vendor, VendorPrice } from '../types/vendor_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';
import { serviceProvider } from './catalog_functions';
import { addDays, toDayString } from './work_order_functions';

export const OUTSOURCING_STATUS_OPTIONS: Option<OutsourcingStatus>[] = [
  { value: 'to-send', label: 'To send' },
  { value: 'sent', label: 'Sent' },
  { value: 'returned', label: 'Returned' },
  { value: 'checked', label: 'Checked' },
];

export const OUTSOURCING_STATUS_TONES: Record<OutsourcingStatus, BadgeTone> = {
  'to-send': 'warning',
  sent: 'purple',
  returned: 'accent',
  checked: 'success',
};

export const outsourcingStatusLabel = (status?: OutsourcingStatus) => labelFrom(OUTSOURCING_STATUS_OPTIONS, status);

export function nextOutsourcingStatus(status: OutsourcingStatus): OutsourcingStatus | undefined {
  const index = OUTSOURCING_STATUS_OPTIONS.findIndex((option) => option.value === status);
  return OUTSOURCING_STATUS_OPTIONS[index + 1]?.value;
}

// Still going on: not checked back in yet
export const isOpenOutsourcing = (record: Pick<Outsourcing, 'status'>) => record.status !== 'checked';

// Sent, not back yet, and past its expected return day
export const isOverdueBack = (record: Pick<Outsourcing, 'status' | 'expectedBackDate'>, today = new Date()) =>
  record.status === 'sent' && Boolean(record.expectedBackDate) && (record.expectedBackDate as string) < toDayString(today);

// The batch's outsourced services: on the batch and on its item lines (e.g. Dry Cleaning on one suit)
export function outsourcedServiceIds(batch: Pick<Batch, 'services' | 'itemLines'>, services: Map<string, Pick<Service, 'provider'>>): string[] {
  const ids = [...(batch.services ?? []).map((entry) => entry.serviceId), ...(batch.itemLines ?? []).flatMap((line) => [...(line.serviceIds ?? []), ...(line.loadServiceIds ?? [])])];
  return [...new Set(ids)].filter((id) => {
    const service = services.get(id);
    return service ? serviceProvider(service) === 'outsourced' : false;
  });
}

// The vendor to suggest: the first of these services' default vendors
export function suggestedVendorId(serviceIds: string[], services: Map<string, Pick<Service, 'defaultVendorId'>>): string {
  for (const id of serviceIds) {
    const vendorId = services.get(id)?.defaultVendorId;
    if (vendorId) return vendorId;
  }
  return '';
}

// What to print vendor labels for (James, 2026-12-14): the open records, and To vendor batches that don't have one yet,
// as the labels are needed before they're sent. Those get their services' usual vendor, or '' (no vendor on the label)
export function vendorLabelRecords(
  batches: Pick<Batch, 'id' | 'status' | 'services' | 'itemLines'>[],
  records: Outsourcing[],
  services: Map<string, Pick<Service, 'provider' | 'defaultVendorId'>>,
): Pick<Outsourcing, 'id' | 'batchId' | 'vendorId'>[] {
  const open = records.filter(isOpenOutsourcing);
  const waiting = batches.filter((batch) => batch.status === 'to-vendor' && !open.some((record) => record.batchId === batch.id));
  return [...open, ...waiting.map((batch) => ({ id: `batch-${batch.id}`, batchId: batch.id, vendorId: suggestedVendorId(outsourcedServiceIds(batch, services), services) }))];
}

// The outsourced services a vendor does (James, 2026-12-07): its default vendor (Done by) is this vendor, or the vendor
// has a price for it
export function vendorServiceIds(vendor: Pick<Vendor, 'id' | 'prices'>, services: Pick<Service, 'id' | 'provider' | 'defaultVendorId'>[]): string[] {
  const priced = new Set((vendor.prices ?? []).map((price) => price.serviceId));
  return services.filter((service) => serviceProvider(service) === 'outsourced' && (service.defaultVendorId === vendor.id || priced.has(service.id))).map((service) => service.id);
}

// How many days the vendor should take (James, 2026-12-07): the longest turnaround of the chosen services that this
// vendor does by default (set on the service's Done by), else the vendor's usual turnaround
export function turnaroundFor(
  vendor: Pick<Vendor, 'id' | 'turnaroundDays'> | undefined,
  serviceIds: string[],
  services: Map<string, Pick<Service, 'defaultVendorId' | 'vendorTurnaroundDays'>>,
): number | null {
  const days = serviceIds
    .map((id) => services.get(id))
    .filter((service) => service && vendor && service.defaultVendorId === vendor.id && service.vendorTurnaroundDays)
    .map((service) => service?.vendorTurnaroundDays as number);
  return days.length ? Math.max(...days) : (vendor?.turnaroundDays ?? null);
}

// Expected back: the day it goes + the vendor's usual turnaround (nothing when there's no turnaround)
export const expectedBackFor = (sentDay: string, turnaroundDays: number | null | undefined) => (turnaroundDays ? addDays(sentDay, turnaroundDays) : null);

// ---------- Cost ----------

export interface CostLine {
  serviceId: string;
  unit: PricingUnit;
  cost: number; // Per unit
  quantity: number | null; // null = can't be worked out (e.g. per sqm, or loads not entered)
  amount: number | null;
}

// How many units of a service the vendor charges for, from the batch: per item = the items with that service (all
// items when it's a batch service), per load = loads, per kg = weight, per batch / fixed = 1
export function vendorQuantity(batch: Pick<Batch, 'itemLines' | 'services' | 'loads' | 'weightKg'>, serviceId: string, unit: PricingUnit): number | null {
  if (unit === 'per_item') {
    const onLines = (batch.itemLines ?? []).filter((line) => (line.serviceIds ?? []).includes(serviceId));
    const lines = onLines.length ? onLines : (batch.itemLines ?? []);
    return lines.reduce((total, line) => total + line.quantity, 0);
  }
  if (unit === 'per_load') return batch.loads ?? null;
  if (unit === 'per_kg') return batch.weightKg ?? null;
  if (unit === 'per_batch' || unit === 'fixed') return 1;
  if (unit === 'free') return 0;
  return null;
}

// The expected cost: the vendor's prices for the record's services × the batch. Services with no vendor price are
// listed as missing.
export function expectedCost(
  record: Pick<Outsourcing, 'serviceIds' | 'sentLines'>,
  batchNow: Pick<Batch, 'itemLines' | 'services' | 'loads' | 'weightKg'> | undefined,
  prices: VendorPrice[],
): { lines: CostLine[]; total: number | null; missing: string[] } {
  // What went out, not what's in the batch now (its items may have gone back to the main batch)
  const batch = batchNow && record.sentLines ? { ...batchNow, itemLines: record.sentLines } : batchNow;
  const lines: CostLine[] = [];
  const missing: string[] = [];
  for (const serviceId of record.serviceIds) {
    const price = prices.find((entry) => entry.serviceId === serviceId);
    if (!price) {
      missing.push(serviceId);
      continue;
    }
    const quantity = batch ? vendorQuantity(batch, serviceId, price.unit) : null;
    lines.push({ serviceId, unit: price.unit, cost: price.cost, quantity, amount: quantity === null ? null : Math.round(price.cost * quantity * 100) / 100 });
  }
  const complete = lines.length > 0 && lines.every((line) => line.amount !== null) && missing.length === 0;
  return { lines, total: complete ? lines.reduce((sum, line) => sum + (line.amount ?? 0), 0) : null, missing };
}

// ---------- The vendor's invoice ----------

export const IVA_RATE_OPTIONS = [21, 10, 4, 0];

// IVA and total from the base and rate, to the cent
export function ivaFrom(base: number, rate: number) {
  const ivaAmount = Math.round(base * rate) / 100;
  return { ivaAmount, total: Math.round((base + ivaAmount) * 100) / 100 };
}

// Invoiced but not paid yet
export const isUnpaid = (record: Pick<Outsourcing, 'invoice'>) => Boolean(record.invoice) && !record.invoice?.paidDate;

// The ids of the services in a vendor's prices (kept in step for searching and delete protection)
export const priceServiceIdsOf = (prices: VendorPrice[] = []) => [...new Set(prices.map((entry) => entry.serviceId))];

// With the vendor now
export const isWithVendor = (record: Pick<Outsourcing, 'status'>) => record.status === 'sent' || record.status === 'returned';

// "2 of 3 back" while some are still out, "2 of 3 came back" once closed without the rest, or '' when all is well
export function shortText(record: Pick<Outsourcing, 'status' | 'sentCount' | 'returnedCount'>): string {
  if (record.returnedCount === null || record.returnedCount === record.sentCount) return '';
  return `${record.returnedCount} of ${record.sentCount} ${record.status === 'checked' ? 'came back' : 'back so far'}`;
}

// What went out: "1 × Jacket, 2 × Trousers", with "(1 back)" on a line that came back short. '' on older records
export const sentItemsText = (record: Pick<Outsourcing, 'sentLines'>, items: Map<string, Pick<CatalogItem, 'name'>>) =>
  (record.sentLines ?? [])
    .map((line) => `${line.quantity} × ${itemLineLabel(line, items)}${line.returned !== undefined && line.returned !== line.quantity ? ` (${line.returned} back)` : ''}`)
    .join(', ');
