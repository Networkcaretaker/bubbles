import type { Batch } from '../types/batch_interface';
import type { CatalogItem } from '../types/item_interface';
import type { Service } from '../types/service_interface';
import type { Vendor } from '../types/vendor_interface';
import type { WorkOrder } from '../types/work_order_interface';
import { plural } from './shared_functions';
import { fromDayString, isActiveWorkOrder, toDayString } from './work_order_functions';

// Hang drying takes 1–2 days, so hang-dry items due within this many days get a warning
export const HANG_DRY_WARNING_DAYS = 2;

// Whole days from today to the due day: 0 = today, 1 = tomorrow, below 0 = overdue
export const daysUntil = (dueDate: string, today = new Date()) =>
  Math.round((fromDayString(dueDate).getTime() - fromDayString(toDayString(today)).getTime()) / 86_400_000);

// "today", "tomorrow", "in 3 days", "2 days ago"
export function dueIn(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days > 1) return `in ${days} days`;
  return days === -1 ? 'yesterday' : `${-days} days ago`;
}

// Warnings when counted items might not be ready by the due day: hang-dry items due within 2 days, and outsourced
// services whose vendor's usual turnaround doesn't fit (or, with no turnaround set, due within 2 days).
// Nothing once the order is ready or handed back.
export function timingWarnings(
  order: Pick<WorkOrder, 'dueDate' | 'status'>,
  batches: Pick<Batch, 'status' | 'itemLines' | 'services'>[],
  items: Map<string, Pick<CatalogItem, 'drying'>>,
  services: Map<string, Pick<Service, 'name' | 'provider' | 'defaultVendorId'>>,
  vendors: Map<string, Pick<Vendor, 'name' | 'turnaroundDays'>>,
  today = new Date(),
): string[] {
  if (!order.dueDate || !isActiveWorkOrder(order) || order.status === 'ready' || order.status === 'out-for-delivery') return [];
  const open = batches.filter((batch) => batch.status !== 'rejoined' && batch.status !== 'ready' && batch.status !== 'split');
  const days = daysUntil(order.dueDate, today);
  const due = `due ${dueIn(days)}`;
  const warnings: string[] = [];

  const hangItems = open.flatMap((batch) => batch.itemLines ?? []).filter((line) => items.get(line.itemId)?.drying === 'hang');
  const hangCount = hangItems.reduce((total, line) => total + line.quantity, 0);
  if (hangCount > 0 && days <= HANG_DRY_WARNING_DAYS) {
    warnings.push(`${plural(hangCount, 'item')} to hang dry, which takes 1–2 days; ${due}.`);
  }

  const serviceIds = new Set(open.flatMap((batch) => [...(batch.services ?? []).map((s) => s.serviceId), ...(batch.itemLines ?? []).flatMap((l) => [...(l.serviceIds ?? []), ...(l.loadServiceIds ?? [])])]));
  for (const serviceId of serviceIds) {
    const service = services.get(serviceId);
    if (service?.provider !== 'outsourced') continue;
    const vendor = service.defaultVendorId ? vendors.get(service.defaultVendorId) : undefined;
    const turnaround = vendor?.turnaroundDays;
    if (turnaround && days < turnaround) {
      warnings.push(`${service.name} goes to ${vendor?.name}, usually ${plural(turnaround, 'day')}; ${due}.`);
    } else if (!turnaround && days <= HANG_DRY_WARNING_DAYS) {
      warnings.push(`${service.name} is outsourced${vendor ? ` (${vendor.name})` : ''}; ${due}.`);
    }
  }
  return warnings;
}
