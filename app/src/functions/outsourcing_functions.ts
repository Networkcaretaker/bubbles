import type { Outsourcing, OutsourcingStatus } from '../types/outsourcing_interface';
import type { Batch } from '../types/batch_interface';
import type { Service } from '../types/service_interface';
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
  const ids = [...(batch.services ?? []).map((entry) => entry.serviceId), ...(batch.itemLines ?? []).flatMap((line) => line.serviceIds ?? [])];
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

// Expected back: the day it goes + the vendor's usual turnaround (nothing when there's no turnaround)
export const expectedBackFor = (sentDay: string, turnaroundDays: number | null | undefined) => (turnaroundDays ? addDays(sentDay, turnaroundDays) : null);

// Returned count differs from what went out
export const countMismatch = (record: Pick<Outsourcing, 'sentCount' | 'returnedCount'>) =>
  record.returnedCount !== null && record.returnedCount !== record.sentCount;
