import type { Batch, BatchColour, BatchItemLine, BatchService, BatchStatus } from '../types/batch_interface';
import type { CatalogItem, ItemCategory } from '../types/item_interface';
import type { PricingUnit, Service } from '../types/service_interface';
import type { WorkOrderStatus } from '../types/work_order_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom, plural } from './shared_functions';
import type { Option } from './shared_functions';
import { itemCategoryLabel, itemSizeLabel, pricingUnitLabel } from './catalog_functions';

// ---------- Status ----------

export const BATCH_STATUS_OPTIONS: Option<BatchStatus>[] = [
  { value: 'sorting', label: 'Sorting' },
  { value: 'counted', label: 'Counted' },
  { value: 'washing', label: 'Washing' },
  { value: 'drying', label: 'Drying' },
  { value: 'ironing', label: 'Ironing' },
  { value: 'packing', label: 'Packing' },
  { value: 'ready', label: 'Ready' },
];

export const BATCH_STATUS_TONES: Record<BatchStatus, BadgeTone> = {
  sorting: 'muted',
  counted: 'brand',
  washing: 'purple',
  drying: 'purple',
  ironing: 'warning',
  packing: 'accent',
  ready: 'success',
};

export const batchStatusLabel = (status?: BatchStatus) => labelFrom(BATCH_STATUS_OPTIONS, status);

export function nextBatchStatus(status: BatchStatus): BatchStatus | undefined {
  const index = BATCH_STATUS_OPTIONS.findIndex((option) => option.value === status);
  return BATCH_STATUS_OPTIONS[index + 1]?.value;
}

// Batch list filter: Active (not ready), or one status ('' = all)
export const BATCH_FILTER_OPTIONS: Option<string>[] = [{ value: 'active', label: 'Active (not ready)' }, ...BATCH_STATUS_OPTIONS];

export const matchesBatchFilter = (batch: Pick<Batch, 'status'>, filter: string) =>
  !filter || (filter === 'active' ? batch.status !== 'ready' : batch.status === filter);

// ---------- The work order follows its batches ----------

// The first batch moves a Received order to Processing; when every batch is Ready the order is Ready; a batch
// moving back from Ready moves a Ready order back to Processing. Scheduled orders and orders already out for
// delivery or handed back are left alone. Returns the new status, or undefined for no change.
export function workOrderStatusFromBatches(current: WorkOrderStatus, batchStatuses: BatchStatus[]): WorkOrderStatus | undefined {
  if (batchStatuses.length === 0) return undefined;
  const allReady = batchStatuses.every((status) => status === 'ready');
  if (current === 'received') return allReady ? 'ready' : 'processing';
  if (current === 'processing' && allReady) return 'ready';
  if (current === 'ready' && !allReady) return 'processing';
  return undefined;
}

// ---------- Colour ----------

export const BATCH_COLOUR_OPTIONS: Option<BatchColour>[] = [
  { value: 'whites', label: 'Whites' },
  { value: 'lights', label: 'Lights' },
  { value: 'colours', label: 'Colours' },
  { value: 'darks', label: 'Darks' },
  { value: 'mixed', label: 'Mixed' },
];

export const batchColourLabel = (colour?: BatchColour | null) => labelFrom(BATCH_COLOUR_OPTIONS, colour ?? undefined);

// ---------- Names ----------

// Suggestions when naming a batch (staff can type anything)
export const BATCH_NAME_SUGGESTIONS = [
  'Master Bedroom',
  'Double Bedroom',
  'Twin Bedroom',
  'Single Bedroom',
  'Bathroom',
  'Towels',
  'Pool Towels',
  'Kitchen',
  'Whites',
  'Darks',
  'Mixed',
  'Crew',
];

// "B2 Twin Bedroom"
export const batchLabel = (batch: Pick<Batch, 'number' | 'name'>) => `B${batch.number} ${batch.name}`.trim();

// "Villa Sol 1/3, 2/3" for the bags a batch came from
export const formatBags = (bagNumbers: number[], bagsCount?: number | null) =>
  bagNumbers.length ? bagNumbers.map((bag) => `${bag}/${bagsCount ?? '?'}`).join(', ') : '';

// ---------- Size ----------

// "2 loads · 6.5 kg"
export function formatBatchSize(batch: Pick<Batch, 'loads' | 'weightKg'>): string {
  return [batch.loads ? plural(batch.loads, 'load') : '', batch.weightKg ? `${batch.weightKg} kg` : ''].filter(Boolean).join(' · ');
}

// How many units a batch service is charged on: loads, kg, or 1 for the batch. null = not entered yet.
export function batchServiceQuantity(batch: Pick<Batch, 'loads' | 'weightKg'>, unit: PricingUnit): number | null {
  if (unit === 'per_load') return batch.loads ?? null;
  if (unit === 'per_kg') return batch.weightKg ?? null;
  return 1;
}

// The units a batch service can use
export const BATCH_SERVICE_UNITS: PricingUnit[] = ['per_load', 'per_kg', 'per_batch'];

// "Wash & Dry · per load × 2" / "per kg (weight not entered)"
export function formatBatchService(batch: Pick<Batch, 'loads' | 'weightKg'>, service: BatchService): string {
  const quantity = batchServiceQuantity(batch, service.unit);
  if (quantity === null) return `${pricingUnitLabel(service.unit)} (${service.unit === 'per_kg' ? 'weight' : 'loads'} not entered)`;
  return `${pricingUnitLabel(service.unit)} × ${quantity}`;
}

// ---------- Items and services ----------

// Where a service is charged: on the batch (it's priced per load or per kg, e.g. Wash & Dry) or on each item line
// (per item only, e.g. Roller Ironing). Returns the unit to use on the batch, or null for the item lines.
export function batchUnitFor(service: Pick<Service, 'prices'> | undefined): PricingUnit | null {
  const units = (service?.prices ?? []).map((price) => price.unit);
  if (units.includes('per_load')) return 'per_load';
  if (units.includes('per_kg')) return 'per_kg';
  if (units.includes('per_batch')) return 'per_batch';
  return null; // Per item, or no default prices yet
}

// For a new item line: the item's default process split into its per-item services (for the line) and its batch
// services (added to the batch if it doesn't have them yet)
export function splitDefaultServices(item: Pick<CatalogItem, 'defaultServiceIds'> | undefined, services: Map<string, Service>) {
  const lineServiceIds: string[] = [];
  const batchServices: BatchService[] = [];
  for (const serviceId of item?.defaultServiceIds ?? []) {
    const unit = batchUnitFor(services.get(serviceId));
    if (unit) batchServices.push({ serviceId, unit });
    else lineServiceIds.push(serviceId);
  }
  return { lineServiceIds, batchServices };
}

// Adds the services the batch doesn't have yet, keeping the existing ones (and their units) as they are
export function mergeBatchServices(current: BatchService[], added: BatchService[]): BatchService[] {
  const result = [...current];
  for (const service of added) {
    if (!result.some((existing) => existing.serviceId === service.serviceId)) result.push(service);
  }
  return result;
}

// The ids kept in step for searching and delete protection
export const itemIdsOf = (lines: BatchItemLine[]) => [...new Set(lines.map((line) => line.itemId))];
export const serviceIdsOf = (services: BatchService[], lines: BatchItemLine[]) => [
  ...new Set([...services.map((service) => service.serviceId), ...lines.flatMap((line) => line.serviceIds)]),
];

export const itemCount = (lines: BatchItemLine[]) => lines.reduce((total, line) => total + line.quantity, 0);

// The item categories in a batch, e.g. "Bed linen, Towels" (a batch has no type of its own)
export function batchCategories(lines: BatchItemLine[], items: Map<string, Pick<CatalogItem, 'category'>>): ItemCategory[] {
  const categories: ItemCategory[] = [];
  for (const line of lines) {
    const category = items.get(line.itemId)?.category;
    if (category && !categories.includes(category)) categories.push(category);
  }
  return categories;
}

export const formatCategories = (categories: ItemCategory[]) => categories.map((category) => itemCategoryLabel(category)).join(', ');

// "Superking Duvet Cover" / "Pillow Case"
export function itemLineName(line: Pick<BatchItemLine, 'itemId' | 'size'>, items: Map<string, Pick<CatalogItem, 'name'>>): string {
  const name = items.get(line.itemId)?.name ?? 'Deleted item';
  return line.size && line.size !== 'standard' ? `${itemSizeLabel(line.size)} ${name}` : name;
}

// Item lines grouped by their group label, in the order the groups first appear. Lines with no group come first.
export function groupItemLines(lines: BatchItemLine[]): { group: string; lines: BatchItemLine[] }[] {
  const groups: { group: string; lines: BatchItemLine[] }[] = [];
  for (const line of lines) {
    const group = line.group?.trim() ?? '';
    let entry = groups.find((g) => g.group === group);
    if (!entry) {
      entry = { group, lines: [] };
      if (group === '') groups.unshift(entry);
      else groups.push(entry);
    }
    entry.lines.push(line);
  }
  return groups;
}

// Group labels used so far in a batch, for suggestions
export const groupNames = (lines: BatchItemLine[]) => [...new Set(lines.map((line) => line.group?.trim() ?? '').filter(Boolean))];
