import type { PackageLine } from '../types/package_interface';
import type { LabelDesign, LabelKind } from '../types/label_interface';
import type { Batch } from '../types/batch_interface';
import type { JobType } from '../types/client_interface';
import type { WorkOrder } from '../types/work_order_interface';
import type { Outsourcing } from '../types/outsourcing_interface';
import { defaultDesignFor, showsPackageCount } from './label_functions';
import type { BatchDesignKind } from './label_functions';
import type { LabelData } from './label_functions';
import { bagLabels, formatDueDate, workOrderNumber } from './work_order_functions';
import { batchCode, itemCount } from './batch_functions';
import { plural } from './shared_functions';

// Packages in a list of lines: Superking Set × 2 + Towels × 3 = 5
export const packageCount = (lines: Pick<PackageLine, 'quantity'>[]) => lines.reduce((total, line) => total + line.quantity, 0);

// Descriptions used before, most used first, for suggestions ("Superking Set", "Towels"…)
export function usedDescriptions(lines: Pick<PackageLine, 'description'>[]): string[] {
  const counts = new Map<string, { text: string; count: number }>();
  for (const line of lines) {
    const text = line.description.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { text, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text)).map((entry) => entry.text);
}

// The kind of label a package line prints
export const packageLabelKind = (line: Pick<PackageLine, 'stain'>): LabelKind => (line.stain ? 'stain' : 'package');

// Names shown on labels: "Mallorca Properties", "Villa Sol"
export interface LabelNames {
  client?: string;
  clientJob?: string;
}

// A walk-in's "General" job isn't a place, so its labels show just the client
export const labelNames = (clientName: string | undefined, job: { name: string; jobType: string } | undefined): LabelNames => ({
  client: clientName,
  clientJob: job && job.jobType !== 'general' ? job.name : undefined,
});

// What one package line's labels print
export function packageLabelData(
  line: Pick<PackageLine, 'description'>,
  batch: Pick<Batch, 'name'> | undefined,
  order: Pick<WorkOrder, 'number' | 'dueDate'> | undefined,
  names: LabelNames,
): LabelData {
  return {
    client: names.client,
    clientJob: names.clientJob,
    batch: batch?.name,
    package: line.description,
    workOrder: order ? workOrderNumber(order) : undefined,
    dueDate: order?.dueDate ? formatDueDate(order.dueDate) : undefined,
  };
}

// One kind of label to print: the design (the kind's default), what goes on it, and how many copies
export interface LabelToPrint {
  key: string;
  design: LabelDesign;
  data: LabelData;
  copies: number;
  caption: string; // e.g. "Superking Set × 2" or "Bag 1 of 3"
  blocked?: boolean; // Shown greyed, not printable here (e.g. a Ready batch's labels on the work order)
  group?: string; // Shown under this group's heading in the print panel (e.g. the batch's id)
}

// The intake bag labels for a work order: one per bag ("Villa Sol 1/3", "2/3"…). The bag name is the Client Job
// (or the client's, for a walk-in).
export function intakeBagLabels(order: Pick<WorkOrder, 'id' | 'number' | 'dueDate' | 'bagsCount'>, bagName: string, names: LabelNames, designs: LabelDesign[]): LabelToPrint[] {
  const design = defaultDesignFor('intake-bag', designs);
  if (!design) return [];
  return bagLabels(bagName, order.bagsCount).map((bag, index) => ({
    key: `${order.id}-bag-${index + 1}`,
    design,
    copies: 1,
    caption: `Bag ${index + 1} of ${order.bagsCount}`,
    data: { client: names.client, clientJob: names.clientJob, bag, workOrder: workOrderNumber(order), dueDate: order.dueDate ? formatDueDate(order.dueDate) : undefined },
  }));
}

// The vendor labels for outsourcing records: one per batch going out (see vendorLabelRecords), using the Vendor label's default design with
// the vendor's name filled in (Phase 7d)
export function vendorLabels(
  records: Pick<Outsourcing, 'id' | 'batchId' | 'vendorId'>[],
  batches: Map<string, Pick<Batch, 'name' | 'number' | 'subNumber' | 'itemLines'>>,
  vendorNames: Map<string, string>,
  order: Pick<WorkOrder, 'number' | 'dueDate'> | undefined,
  names: LabelNames,
  designs: LabelDesign[],
  count = 1, // How many labels (packages) for each record (James, 2026-12-07): numbered 1/3, 2/3… when the design shows the count
): LabelToPrint[] {
  const design = defaultDesignFor('vendor', designs);
  if (!design) return [];
  const total = Math.max(1, Math.round(count));
  return records.flatMap((record) => {
    const vendor = vendorNames.get(record.vendorId);
    const batch = batches.get(record.batchId);
    const to = vendor ?? (record.vendorId ? 'vendor' : 'vendor not chosen yet');
    const label: LabelToPrint = {
      key: `vendor-${record.id}`,
      design,
      copies: total,
      caption: `${batch?.name ?? 'Batch'} → ${to}${total > 1 ? ` × ${total}` : ''}`,
      data: {
        client: names.client,
        clientJob: names.clientJob,
        batch: batch?.name,
        batchCode: batch ? batchCode(batch) : undefined,
        itemCount: batch ? plural(itemCount(batch.itemLines ?? []), 'item') : undefined,
        vendor,
        workOrder: order ? workOrderNumber(order) : undefined,
        dueDate: order?.dueDate ? formatDueDate(order.dueDate) : undefined,
      },
    };
    if (!showsPackageCount(design)) return [label];
    // Each label its own number: 1/3, 2/3, 3/3
    return Array.from({ length: total }, (_, index) => ({
      ...label,
      key: `${label.key}-${index + 1}`,
      copies: 1,
      caption: `${batch?.name ?? 'Batch'} → ${to} ${index + 1}/${total}`,
      data: { ...label.data, packageCount: `${index + 1}/${total}` },
    }));
  });
}

// Package and stained labels: the batch can pick its design, else its Client Job type's design, else the Default.

// Where the batch keeps its pick for each kind
export const BATCH_DESIGN_FIELD = { package: 'packageLabelId', stain: 'stainLabelId' } as const satisfies Record<BatchDesignKind, keyof Batch>;

type BatchDesignPicks = Pick<Batch, 'packageLabelId' | 'stainLabelId'>;

// The design of this kind set for a Client Job type (e.g. Motor Yacht), if there is one
export const jobTypeDesign = (kind: BatchDesignKind, jobType: JobType | undefined, designs: LabelDesign[]) =>
  jobType ? designs.find((design) => design.kind === kind && design.jobTypes?.includes(jobType)) : undefined;

// The design a batch follows when it hasn't picked one: its job type's design, else the kind's Default
export const followedDesign = (kind: BatchDesignKind, jobType: JobType | undefined, designs: LabelDesign[]) =>
  jobTypeDesign(kind, jobType, designs) ?? defaultDesignFor(kind, designs);

// The design a batch prints this kind with: the one chosen on the batch, else its job type's, else the Default
export function batchDesignFor(kind: BatchDesignKind, batch: Partial<BatchDesignPicks> | undefined, designs: LabelDesign[], jobType?: JobType): LabelDesign | undefined {
  const pickedId = batch?.[BATCH_DESIGN_FIELD[kind]];
  const chosen = pickedId ? designs.find((design) => design.id === pickedId && design.kind === kind) : undefined;
  return chosen ?? followedDesign(kind, jobType, designs);
}

// The designs to build labels from when some were picked just for this printing (Laundry app → Labels): each picked one
// becomes its kind's Default, which intake bag and vendor labels print with
export function designsPrintingWith(pickedIds: string[], designs: LabelDesign[]): LabelDesign[] {
  const pickedKinds = new Set(designs.filter((design) => pickedIds.includes(design.id)).map((design) => design.kind));
  return designs.map((design) => (pickedKinds.has(design.kind) ? { ...design, isDefault: pickedIds.includes(design.id) } : design));
}

// The package labels for some package lines: one entry per line, with its quantity as copies. Packages print with
// their batch's package design; a stain that can't be removed prints with its batch's stained label design.
// A design with the package count numbers every package across its batch, in packing order (stain packages too):
// "1/7"… "7/7". Each package is then its own label, so reprinting one keeps its number. The lines must be in packing
// order and include all of the batch's lines.
export function packageLabels(
  lines: PackageLine[],
  batches: Map<string, Pick<Batch, 'name'> & Partial<BatchDesignPicks>>,
  order: Pick<WorkOrder, 'number' | 'dueDate'> | undefined,
  names: LabelNames,
  designs: LabelDesign[],
  jobType?: JobType, // The Client Job's type, for its package and stained designs
): LabelToPrint[] {
  // Each batch's total, and how many of its packages come before the line being labelled
  const totals = new Map<string, number>();
  for (const line of lines) totals.set(line.batchId, (totals.get(line.batchId) ?? 0) + line.quantity);
  const before = new Map<string, number>();

  return lines.flatMap((line) => {
    const batch = batches.get(line.batchId);
    const design = batchDesignFor(line.stain ? 'stain' : 'package', batch, designs, jobType);
    const first = (before.get(line.batchId) ?? 0) + 1;
    before.set(line.batchId, first - 1 + line.quantity);
    if (!design) return [];
    const data = packageLabelData(line, batch, order, names);
    if (!showsPackageCount(design)) {
      return [{ key: line.id, design, copies: line.quantity, caption: `${line.description} × ${line.quantity}`, data }];
    }
    const total = totals.get(line.batchId) ?? line.quantity;
    return Array.from({ length: line.quantity }, (_, index) => {
      const count = `${first + index}/${total}`;
      return { key: `${line.id}-${first + index}`, design, copies: 1, caption: `${line.description} ${count}`, data: { ...data, packageCount: count } };
    });
  });
}
