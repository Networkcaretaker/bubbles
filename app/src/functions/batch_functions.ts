import type { Batch, BatchChargeBy, BatchColour, BatchItemLine, BatchService, BatchStatus, SubBatchReason } from '../types/batch_interface';
import type { CatalogItem, ItemCategory, ItemSize } from '../types/item_interface';
import type { PricingUnit, Service } from '../types/service_interface';
import type { ExpectedItem, WorkOrderStatus } from '../types/work_order_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom, plural } from './shared_functions';
import type { Option } from './shared_functions';
import { chargedInLoad, itemCategoryLabel, itemSizeLabel, pricingUnitLabel, usualServices } from './catalog_functions';

// ---------- Status ----------

export const BATCH_STATUS_OPTIONS: Option<BatchStatus>[] = [
  { value: 'sorting', label: 'Sorting' },
  { value: 'counted', label: 'Counted' },
  { value: 'treatment', label: 'Treatment' },
  { value: 'wash-queue', label: 'Wash queue' },
  { value: 'washing', label: 'Washing' },
  { value: 'washed', label: 'Washed' },
  { value: 'dry-queue', label: 'Dry queue' },
  { value: 'drying', label: 'Drying' },
  { value: 'hang-drying', label: 'Hang drying' },
  { value: 'dried', label: 'Dried' },
  { value: 'ready-to-iron', label: 'Ready to iron' },
  { value: 'iron-queue', label: 'Iron queue' },
  { value: 'ironing', label: 'Ironing' },
  { value: 'ironed', label: 'Ironed' },
  { value: 'to-vendor', label: 'To vendor' },
  { value: 'at-vendor', label: 'At vendor' },
  { value: 'packing', label: 'Packing' },
  { value: 'ready', label: 'Ready' },
];

export const BATCH_STATUS_TONES: Record<BatchStatus, BadgeTone> = {
  sorting: 'muted',
  counted: 'brand',
  treatment: 'warning',
  'wash-queue': 'accent',
  washing: 'purple',
  washed: 'brand',
  'dry-queue': 'accent',
  drying: 'purple',
  'hang-drying': 'purple',
  dried: 'brand',
  'ready-to-iron': 'brand',
  'iron-queue': 'accent',
  ironing: 'warning',
  ironed: 'brand',
  'to-vendor': 'warning',
  'at-vendor': 'purple',
  packing: 'accent',
  ready: 'success',
  rejoined: 'muted',
  split: 'muted',
};

const REJOINED_OPTION: Option<BatchStatus> = { value: 'rejoined', label: 'Rejoined' };
const SPLIT_OPTION: Option<BatchStatus> = { value: 'split', label: 'Split' };

export const batchStatusLabel = (status?: BatchStatus) => labelFrom([...BATCH_STATUS_OPTIONS, REJOINED_OPTION, SPLIT_OPTION], status);

// A queued batch's place in its machine's queue (James, 2026-12-08): its position, else when it was queued
export const queuePosition = (batch: Pick<Batch, 'queue'>) => batch.queue?.position ?? (batch.queue ? Date.parse(batch.queue.queuedAt) : Infinity);

// One machine's queue, first to go first
export const QUEUE_STATUS: Record<'wash' | 'dry' | 'iron' | 'pack', BatchStatus> = { wash: 'wash-queue', dry: 'dry-queue', iron: 'iron-queue', pack: 'packing' };

export type QueueKind = 'wash' | 'dry' | 'iron';

// The queue a batch can join from its status (James, 2026-12-11, as in the Laundry app): Counted → wash queue,
// Washed → dry queue, Ready to iron → iron queue. Anything else: none.
export function queueKindFor(batch: Pick<Batch, 'status'>): QueueKind | null {
  if (batch.status === 'counted') return 'wash';
  if (batch.status === 'washed') return 'dry';
  if (batch.status === 'ready-to-iron') return 'iron';
  return null;
}

export const machineQueue = <T extends Pick<Batch, 'queue' | 'status'>>(batches: T[], machineId: string, kind: 'wash' | 'dry' | 'iron' | 'pack' = 'wash') =>
  batches
    .filter((batch) => batch.status === QUEUE_STATUS[kind] && batch.queue?.machineId === machineId)
    .sort((a, b) => queuePosition(a) - queuePosition(b));

// The usual next status. Treatment and At vendor are side steps: Counted and Treatment go on to Washing, Ironing
// goes to Packing, and At vendor comes back to Packing.
export function nextBatchStatus(status: BatchStatus): BatchStatus | undefined {
  if (status === 'counted' || status === 'treatment') return 'washing';
  if (status === 'washed') return 'drying'; // The dry queue is set by queueing, not as the usual next status
  if (status === 'drying' || status === 'hang-drying') return 'dried';
  if (status === 'ready-to-iron') return 'ironing'; // Likewise the iron queue
  if (status === 'dried') return 'packing'; // Dried = needs no ironing
  if (status === 'ironing') return 'ironed';
  if (status === 'ironed' || status === 'at-vendor') return 'packing';
  const index = BATCH_STATUS_OPTIONS.findIndex((option) => option.value === status);
  return index === -1 ? undefined : BATCH_STATUS_OPTIONS[index + 1]?.value;
}

// The packing queue (James, 2026-12-09): every batch at Packing, in queue order. Batches that got to Packing another
// way (back from a vendor, or set by hand) have no queue place yet: they go after, oldest change first.
export const packingPosition = (batch: Pick<Batch, 'queue' | 'timestamp'>) =>
  batch.queue?.position ?? (batch.queue ? Date.parse(batch.queue.queuedAt) : Date.parse(batch.timestamp?.updatedAt ?? '') || Number.MAX_SAFE_INTEGER);

// Ready to pack (James, 2026-12-09): Ironed batches, and Dried ones (which need no ironing)
export const readyToPack = (batch: Pick<Batch, 'status'>) => batch.status === 'ironed' || batch.status === 'dried';

// Where a batch goes when its drying finishes (James, 2026-12-09): Ready to iron if it needs ironing, else Dried.
// Keep in step with functions/src/autoRun.ts.
export const driedStatus = (batch: Pick<Batch, 'itemLines' | 'services' | 'backFromVendor'>, serviceById: Map<string, Pick<Service, 'category' | 'provider'>>): BatchStatus =>
  needsIroning(batch, serviceById) ? 'ready-to-iron' : 'dried';

// Does the batch need ironing? (James, 2026-12-09) Yes when any of its items, or the batch itself, has an in-house
// service in the Ironing & Pressing category: when its drying finishes it goes to Ready to iron, else to Dried (for
// Packing). Outsourced ironing doesn't count (it goes to a vendor).
// Back from a vendor, what was said at check-in goes first (James, 2026-12-14).
export function needsIroning(
  batch: Pick<Batch, 'itemLines' | 'services' | 'backFromVendor'>,
  serviceById: Map<string, Pick<Service, 'category' | 'provider'>>,
): boolean {
  if (batch.backFromVendor) return batch.backFromVendor.ironing;
  const ids = [
    ...(batch.itemLines ?? []).filter((line) => line.quantity > 0).flatMap((line) => [...line.serviceIds, ...(line.loadServiceIds ?? [])]),
    ...(batch.services ?? []).map((entry) => entry.serviceId),
  ];
  return ids.some((id) => {
    const service = serviceById.get(id);
    return service?.category === 'ironing-and-pressing' && service.provider !== 'outsourced';
  });
}

// Still being worked on: not ready, not a sub-batch whose items have all gone back, and not a main batch whose items
// have all been split off (their sub-batches are the work)
export const isActiveBatch = (batch: Pick<Batch, 'status'>) => batch.status !== 'ready' && batch.status !== 'rejoined' && batch.status !== 'split';

// Batch list filter: Active, or one status ('' = all)
export const BATCH_FILTER_OPTIONS: Option<string>[] = [{ value: 'active', label: 'Active (not ready)' }, ...BATCH_STATUS_OPTIONS, REJOINED_OPTION, SPLIT_OPTION];

export const matchesBatchFilter = (batch: Pick<Batch, 'status'>, filter: string) =>
  !filter || (filter === 'active' ? isActiveBatch(batch) : batch.status === filter);

// ---------- The work order follows its batches ----------

// The first batch moves a Received order to Processing; when every batch is Ready the order is Ready; a batch
// moving back from Ready moves a Ready order back to Processing. Scheduled orders and orders already out for
// delivery or handed back are left alone. Returns the new status, or undefined for no change.
// Rejoined sub-batches are history and don't count, nor do main batches with every item split off (Split).
export function workOrderStatusFromBatches(current: WorkOrderStatus, allStatuses: BatchStatus[]): WorkOrderStatus | undefined {
  const batchStatuses = allStatuses.filter((status) => status !== 'rejoined' && status !== 'split');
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

// A batch's short description in the Laundry app: "Whites · Bag 1, 2 of 3"
export const batchSummary = (batch: Pick<Batch, 'colour' | 'bagNumbers'>, bagsCount?: number | null) =>
  [batch.colour && batchColourLabel(batch.colour), batch.bagNumbers.length > 0 && `Bag ${batch.bagNumbers.join(', ')}${bagsCount ? ` of ${bagsCount}` : ''}`]
    .filter(Boolean)
    .join(' · ');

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

// "B2" / "B1.2"
export const batchCode = (batch: Pick<Batch, 'number' | 'subNumber'>) => (batch.subNumber ? `B${batch.number}.${batch.subNumber}` : `B${batch.number}`);

// "B2 Twin Bedroom" / "B1.2 Stain treatment"
export const batchLabel = (batch: Pick<Batch, 'number' | 'subNumber' | 'name'>) => `${batchCode(batch)} ${batch.name}`.trim();

// Main batches in number order, each followed by its sub-batches
export const sortBatches = <T extends Pick<Batch, 'number' | 'subNumber'>>(batches: T[]) =>
  [...batches].sort((a, b) => a.number - b.number || (a.subNumber ?? 0) - (b.subNumber ?? 0));

// ---------- Sub-batches ----------

export const isSubBatch = (batch: Pick<Batch, 'parentBatchId'>) => Boolean(batch.parentBatchId);

export const SUB_BATCH_REASON_OPTIONS: Option<SubBatchReason>[] = [
  { value: 'stain-treatment', label: 'Stain treatment' },
  { value: 'rewash', label: 'Rewash' },
  { value: 'hang-drying', label: 'Hang drying' },
  { value: 'outsourcing', label: 'Outsourcing' },
  { value: 'other', label: 'Other' },
];

export const subBatchReasonLabel = (reason?: SubBatchReason | null) => labelFrom(SUB_BATCH_REASON_OPTIONS, reason ?? undefined);

// The sub-batches a main batch is waiting for: still holding items and not Ready yet (e.g. in stain treatment).
// Worked out, not stored: it clears itself when the items come back or the sub-batch is ready.
export function waitingFor<T extends Pick<Batch, 'parentBatchId' | 'status' | 'itemLines'>>(batch: Pick<Batch, 'id'>, batches: T[]): T[] {
  return batches.filter(
    (sub) => sub.parentBatchId === batch.id && sub.status !== 'ready' && sub.status !== 'rejoined' && (sub.itemLines ?? []).length > 0,
  );
}

// Where a batch's split items are (James, 2026-12-07), for its card. A main batch: "1 split to B7.1" (items still
// in sub-batches, not Rejoined ones), or '' when none are. A sub-batch: "Outsourcing · from B7".
export function splitNote(batch: Pick<Batch, 'id' | 'number' | 'parentBatchId' | 'reason'>, batches: Pick<Batch, 'number' | 'subNumber' | 'parentBatchId' | 'status' | 'itemLines'>[]): string {
  if (batch.parentBatchId) return [subBatchReasonLabel(batch.reason), `from ${batchCode({ number: batch.number })}`].filter(Boolean).join(' · ');
  const subs = splitSubs(batch, batches);
  if (subs.length === 0) return '';
  const count = subs.reduce((sum, sub) => sum + itemCount(sub.itemLines ?? []), 0);
  return `${count} split to ${subs.map(batchCode).join(', ')}`;
}

// A main batch's sub-batches that still hold items (not Rejoined), in number order
export function splitSubs<T extends Pick<Batch, 'subNumber' | 'number' | 'parentBatchId' | 'status' | 'itemLines'>>(batch: Pick<Batch, 'id'>, batches: T[]): T[] {
  return sortBatches(batches.filter((sub) => sub.parentBatchId === batch.id && sub.status !== 'rejoined' && (sub.itemLines ?? []).length > 0));
}

// How many items a batch has: a main batch counts the ones split off into its sub-batches too (James, 2026-12-07)
export function fullItemCount(batch: Pick<Batch, 'id' | 'parentBatchId' | 'itemLines'>, batches: Pick<Batch, 'number' | 'subNumber' | 'parentBatchId' | 'status' | 'itemLines'>[]): number {
  if (batch.parentBatchId) return itemCount(batch.itemLines ?? []);
  return itemCount(batch.itemLines ?? []) + splitSubs(batch, batches).reduce((sum, sub) => sum + itemCount(sub.itemLines ?? []), 0);
}

// "Waiting for B1.1 Stain treatment (2 items)" / "Waiting for 2 sub-batches (5 items)", or '' when it isn't waiting
export function formatWaiting(subs: Pick<Batch, 'number' | 'subNumber' | 'name' | 'itemLines'>[]): string {
  if (subs.length === 0) return '';
  const total = subs.reduce((sum, sub) => sum + itemCount(sub.itemLines ?? []), 0);
  return subs.length === 1
    ? `Waiting for ${batchLabel(subs[0])} (${plural(total, 'item')})`
    : `Waiting for ${subs.length} sub-batches (${plural(total, 'item')})`;
}

// Why a sub-batch's items can't go back to its main batch yet, or '' when they can (James, 2026-12-14). Not while it's at
// the vendor. Once back, clean items wait until the main batch is past drying, so they're never washed again.
export function returnBlocked(
  sub: Pick<Batch, 'number' | 'subNumber' | 'status' | 'backFromVendor'>,
  main: Pick<Batch, 'number' | 'subNumber' | 'status'>,
): string {
  if (sub.status === 'at-vendor') return `${batchCode(sub)} is at the vendor: use Back from vendor when it comes back.`;
  if (!sub.backFromVendor) return '';
  if (sub.status === 'iron-queue' || sub.status === 'ironing') return `${batchCode(sub)} goes back to ${batchCode(main)} once its ironing is finished.`;
  if (main.status === 'split') return '';
  if (sub.status === 'ready-to-iron') return main.status === 'ready-to-iron' ? '' : `${batchCode(sub)} needs ironing before it goes back to ${batchCode(main)}.`;
  if (main.status === 'ready') return sub.status === 'ready' ? '' : `${batchCode(main)} is already packed: pack ${batchCode(sub)} on its own.`;
  if (main.status === 'dried' || main.status === 'ironed' || main.status === 'packing') return '';
  return `${batchCode(main)} is still at ${batchStatusLabel(main.status)}. These items are clean, so they wait here until it's Dried or Ironed, or can be packed on their own.`;
}

// What a Split main batch becomes when a sub-batch's items come back to it: where those items are when they've been to
// a vendor (clean, so not to wash), else Counted
export function reopenedStatus(sub: Pick<Batch, 'status' | 'backFromVendor' | 'queue'>): BatchStatus {
  if (!sub.backFromVendor) return 'counted';
  if (sub.status === 'packing') return sub.queue?.from ?? 'dried';
  return sub.status;
}

// Where a batch is in the loop when stains are found: sending items back for treatment makes sense from here
export const canSendForTreatment = (batch: Pick<Batch, 'parentBatchId' | 'status' | 'itemLines'>) =>
  !batch.parentBatchId && ['drying', 'hang-drying', 'ironing', 'packing'].includes(batch.status) && (batch.itemLines ?? []).length > 0;

// A new sub-batch's status: stain treatment starts at Treatment; anything else carries on where the batch was
export function subBatchStartStatus(reason: SubBatchReason, sourceStatus: BatchStatus): BatchStatus {
  if (reason === 'stain-treatment') return 'treatment';
  if (reason === 'outsourcing') return 'to-vendor'; // Waiting to be sent (James, 2026-12-07)
  if (reason === 'rewash') return 'counted'; // Ready for a wash queue again (James, 2026-12-09)
  return sourceStatus === 'rejoined' || sourceStatus === 'split' ? 'counted' : sourceStatus;
}

// How many of one item line to move
export interface LineMove {
  lineId: string;
  quantity: number;
}

const sameIds = (a: string[] = [], b: string[] = []) => [...a].sort().join() === [...b].sort().join();

// Lines are "the same" when item, size, group, description and services match, so items going back join their old line. With other
// services (e.g. dry cleaning added in the sub-batch) they get a line of their own, so nothing is lost or over-charged.
type LineKey = Pick<BatchItemLine, 'itemId' | 'size' | 'group' | 'description' | 'serviceIds' | 'loadServiceIds'>;
const sameLine = (a: LineKey, b: LineKey) =>
  a.itemId === b.itemId &&
  (a.size ?? null) === (b.size ?? null) &&
  (a.group ?? '') === (b.group ?? '') &&
  (a.description ?? '') === (b.description ?? '') &&
  sameIds(a.serviceIds, b.serviceIds) &&
  sameIds(a.loadServiceIds, b.loadServiceIds);

// Moves items from one batch's lines to another's: takes the quantities off `from` (removing lines that reach 0)
// and adds them to `to` (joining a matching line, else a new line with the same size, group and services).
// Throws if a line is missing, a quantity is more than the line has, or nothing would move.
export function moveItems(from: BatchItemLine[], to: BatchItemLine[], moves: LineMove[], newId: () => string) {
  const wanted = moves.filter((move) => move.quantity > 0);
  if (wanted.length === 0) throw new Error('Choose how many items to move.');
  let source = [...from];
  let target = [...to];
  let moved = 0;
  for (const move of wanted) {
    const line = source.find((l) => l.id === move.lineId);
    if (!line) throw new Error('One of those item lines has changed. Reload and try again.');
    if (!Number.isInteger(move.quantity) || move.quantity > line.quantity) {
      throw new Error(`There are only ${line.quantity} on that line.`);
    }
    source = source
      .map((l) => (l.id === line.id ? { ...l, quantity: l.quantity - move.quantity } : l))
      .filter((l) => l.quantity > 0);
    const match = target.find((l) => sameLine(l, line));
    target = match
      ? target.map((l) => (l.id === match.id ? { ...l, quantity: l.quantity + move.quantity } : l))
      : [...target, { ...line, id: newId(), quantity: move.quantity }];
    moved += move.quantity;
  }
  return { from: source, to: target, moved };
}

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

// For a new item line: the item's usual services split by how the item says they're charged (Phase 8a/8b). Per load,
// per kg or per batch → in the load (charged on the batch); anything else (per item) → per item on the line.
export function splitDefaultServices(item: Pick<CatalogItem, 'prices'> | undefined) {
  const lineServiceIds: string[] = [];
  const loadServiceIds: string[] = [];
  for (const entry of usualServices(item)) {
    if (chargedInLoad(entry.unit)) loadServiceIds.push(entry.serviceId);
    else lineServiceIds.push(entry.serviceId);
  }
  return { lineServiceIds, loadServiceIds };
}

// The per-item services an item offers (for the item line form): its price rows that aren't charged in the load
export const lineServiceIdsFor = (item: Pick<CatalogItem, 'prices'> | undefined) => [
  ...new Set((item?.prices ?? []).filter((entry) => !chargedInLoad(entry.unit)).map((entry) => entry.serviceId)),
];

// The in-the-load services an item offers: its price rows charged per load / kg / batch
export const loadServiceIdsFor = (item: Pick<CatalogItem, 'prices'> | undefined) => [
  ...new Set((item?.prices ?? []).filter((entry) => chargedInLoad(entry.unit)).map((entry) => entry.serviceId)),
];

// ---------- How the batch is charged (Phase 8b) ----------

export const CHARGE_BY_OPTIONS: (Option<BatchChargeBy> & { hint: string })[] = [
  { value: 'load', label: 'By load', hint: 'In-the-load services × the batch’s loads' },
  { value: 'kg', label: 'By weight', hint: 'In-the-load services × the batch’s kg' },
  { value: 'item', label: 'Per item', hint: 'Every service charged on each item (e.g. a crew’s laundry)' },
];

export const chargeByOf = (batch: Pick<Batch, 'chargeBy'>): BatchChargeBy => batch.chargeBy ?? 'load';
export const chargeByLabel = (batch: Pick<Batch, 'chargeBy'>) => labelFrom(CHARGE_BY_OPTIONS, chargeByOf(batch));

// The in-the-load services the batch's lines need, in the order they first appear
export const loadServiceIdsOf = (lines: BatchItemLine[]) => [...new Set(lines.flatMap((line) => line.loadServiceIds ?? []))];

// The batch's services, worked out (never edited directly): its lines' in-the-load services charged per load or per
// kg, then the extras added by hand. None from the lines when it's charged per item (they go on each item instead) or
// on a sub-batch (its items are washed in the main batch's loads, so they'd be charged twice).
export function workedOutServices(batch: Pick<Batch, 'itemLines' | 'chargeBy' | 'extraServices' | 'parentBatchId'>): BatchService[] {
  const extras = batch.extraServices ?? [];
  const chargeBy = chargeByOf(batch);
  if (batch.parentBatchId || chargeBy === 'item') return extras;
  const unit: PricingUnit = chargeBy === 'kg' ? 'per_kg' : 'per_load';
  const fromLines = loadServiceIdsOf(batch.itemLines ?? [])
    .filter((serviceId) => !extras.some((extra) => extra.serviceId === serviceId))
    .map((serviceId) => ({ serviceId, unit }));
  return [...fromLines, ...extras];
}

// What's missing for the batch's charges: loads for per-load services, the weight for per-kg ones
export function missingSize(batch: Pick<Batch, 'loads' | 'weightKg' | 'services'>): ('loads' | 'weight')[] {
  const units = (batch.services ?? []).map((service) => service.unit);
  const missing: ('loads' | 'weight')[] = [];
  if (units.includes('per_load') && !batch.loads) missing.push('loads');
  if (units.includes('per_kg') && !batch.weightKg) missing.push('weight');
  return missing;
}

// "Loads not entered" / "Weight not entered" / both
export const missingSizeText = (missing: ('loads' | 'weight')[]) =>
  missing.length === 2 ? 'Loads and weight not entered' : missing[0] === 'loads' ? 'Loads not entered' : 'Weight not entered';

// The ids kept in step for searching and delete protection
export const itemIdsOf = (lines: BatchItemLine[]) => [...new Set(lines.map((line) => line.itemId))];
export const serviceIdsOf = (services: BatchService[], lines: BatchItemLine[]) => [
  ...new Set([...services.map((service) => service.serviceId), ...lines.flatMap((line) => [...line.serviceIds, ...(line.loadServiceIds ?? [])])]),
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

// The item with its description, to tell lines of the same item apart: "Shirt (Blue silk, pearl buttons)"
export const itemLineLabel = (line: Pick<BatchItemLine, 'itemId' | 'size' | 'description'>, items: Map<string, Pick<CatalogItem, 'name'>>) =>
  `${itemLineName(line, items)}${line.description ? ` (${line.description})` : ''}`;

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

// ---------- Expected vs counted, and copying ----------

const itemKey = (entry: Pick<BatchItemLine, 'itemId' | 'size'>) => `${entry.itemId}|${entry.size ?? ''}`;

// Totals per item and size across lines (groups ignored), in the order items first appear
export function totalsByItem(lines: Pick<BatchItemLine, 'itemId' | 'size' | 'quantity'>[]): ExpectedItem[] {
  const totals = new Map<string, ExpectedItem>();
  for (const line of lines) {
    const key = itemKey(line);
    const entry = totals.get(key);
    if (entry) entry.quantity += line.quantity;
    else totals.set(key, { itemId: line.itemId, size: line.size ?? null, quantity: line.quantity });
  }
  return [...totals.values()];
}

// A main batch's full contents: its own lines plus whatever is away in its sub-batches (joined to matching lines).
// Used when copying, so last time's stain-treatment items aren't missing from the copy.
// Descriptions are left out: they're about last time's items.
export function fullLines(main: Pick<Batch, 'id' | 'itemLines'>, batches: Pick<Batch, 'parentBatchId' | 'itemLines'>[]): BatchItemLine[] {
  const lines = (main.itemLines ?? []).map((line) => ({ ...line, description: '' }));
  for (const sub of batches.filter((b) => b.parentBatchId === main.id)) {
    for (const subLine of sub.itemLines ?? []) {
      const line = { ...subLine, description: '' };
      const match = lines.find((l) => sameLine(l, line));
      if (match) match.quantity += line.quantity;
      else lines.push(line);
    }
  }
  return lines;
}

export interface ExpectedRow {
  itemId: string;
  size: ItemSize | null;
  expected: number;
  counted: number;
  difference: number; // counted − expected
}

// One row per item and size that's expected or counted: expected first (in their order), then extras
export function compareExpected(expected: ExpectedItem[], counted: ExpectedItem[]): ExpectedRow[] {
  const countedByKey = new Map(counted.map((entry) => [itemKey(entry), entry.quantity]));
  const rows: ExpectedRow[] = expected.map((entry) => {
    const got = countedByKey.get(itemKey(entry)) ?? 0;
    return { itemId: entry.itemId, size: entry.size ?? null, expected: entry.quantity, counted: got, difference: got - entry.quantity };
  });
  const expectedKeys = new Set(expected.map(itemKey));
  for (const entry of counted) {
    if (!expectedKeys.has(itemKey(entry))) {
      rows.push({ itemId: entry.itemId, size: entry.size ?? null, expected: 0, counted: entry.quantity, difference: entry.quantity });
    }
  }
  return rows;
}

// ---------- Bags ----------

// Every item counted across a work order's batches and sub-batches (each item is only ever in one place)
export const countedItems = (batches: Pick<Batch, 'itemLines'>[]) => batches.reduce((total, batch) => total + itemCount(batch.itemLines ?? []), 0);

export interface BagContents {
  items: ExpectedItem[]; // Per item and size, from the batches listed under this bag
  total: number;
  merged: { batch: Batch; otherBags: number[] }[]; // Batches listed here that also came from other bags
  listedElsewhere: { batch: Batch; firstBag: number }[]; // Batches from this bag whose items are listed with an earlier bag
}

// What was in one bag, for the client. Items are counted per batch, so each batch is listed under one bag: the first
// (lowest) bag it came from (James, 2026-11-18). A batch merged from bags 1 and 2 lists all its items under bag 1,
// and bag 2 says where they are, so every item shows once and the bag totals add up to the count.
export function bagContents(bag: number, batches: Batch[]): BagContents {
  const fromBag = batches.filter((batch) => batch.bagNumbers?.includes(bag) && (batch.itemLines ?? []).length > 0);
  const firstBag = (batch: Batch) => Math.min(...batch.bagNumbers);
  const here = fromBag.filter((batch) => firstBag(batch) === bag);
  const items = totalsByItem(here.flatMap((batch) => batch.itemLines ?? []));
  // A merged batch is named once, even if its sub-batches (which copy its bags) hold some of its items
  const mainOf = (batch: Batch) => batches.find((b) => b.id === batch.parentBatchId) ?? batch;
  const unique = (list: Batch[]) => [...new Map(list.map((batch) => [mainOf(batch).id, mainOf(batch)])).values()];
  return {
    items,
    total: items.reduce((sum, entry) => sum + entry.quantity, 0),
    merged: unique(here.filter((batch) => batch.bagNumbers.length > 1)).map((batch) => ({ batch, otherBags: batch.bagNumbers.filter((other) => other !== bag) })),
    listedElsewhere: unique(fromBag.filter((batch) => firstBag(batch) !== bag)).map((batch) => ({ batch, firstBag: firstBag(batch) })),
  };
}

// Batches holding items that don't say which bag they came from
export const batchesWithoutBags = (batches: Batch[]) => batches.filter((batch) => !(batch.bagNumbers?.length) && (batch.itemLines ?? []).length > 0);

// Group labels used so far in a batch, for suggestions
export const groupNames = (lines: BatchItemLine[]) => [...new Set(lines.map((line) => line.group?.trim() ?? '').filter(Boolean))];
