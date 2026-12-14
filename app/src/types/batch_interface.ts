import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';
import type { ItemSize } from './item_interface';
import type { ProductAmount } from './product_interface';
import type { Note } from './note_interface';

// sorting → counted → (treatment) → washing → drying → ironing → packing → ready. Starting a process step moves its
// batches on (wash → washing, dry / hang dry → drying, iron → ironing, treatment → treatment); staff can also set it.
// 'rejoined' is only for a sub-batch whose items have all gone back to its main batch (kept as history).
// 'at-vendor' while it's out with a vendor (Phase 7): set when its outsourcing record is sent, then on to packing.
// 'to-vendor' (James, 2026-12-07): waiting to be sent to a vendor; a sub-batch split off for Outsourcing starts here.
// 'split' (James, 2026-12-07): a main batch whose items have all been split off into sub-batches; set and cleared
// automatically (back to Counted when items come back or are added). Not active work, like 'rejoined'.
// 'wash-queue' / 'dry-queue' (James, 2026-12-07): waiting for a machine, with `queue` saying which and how. Starting
// the wash (or dry) step moves it on to Washing (Drying) and clears the queue. The dry queue comes later.
// 'washed' (James, 2026-12-08): its wash has finished, ready for a dry queue. Set when a wash step is finished.
// 'dried' (James, 2026-12-08): its drying (dryer or hang drying) has finished, ready for ironing or packing. Set when
// its last running dry / hang-dry step is finished.
// 'ready-to-iron' (James, 2026-12-09): dried and needing ironing (an in-house Ironing & Pressing service on an item
// or the batch). When drying finishes the batch goes to Ready to iron if it needs ironing, else to Dried, which now
// means dried and ready for folding and packing.
// 'hang-drying' (James, 2026-12-09): hanging to dry (a running Hang dry step), instead of Drying, which is now only for
// dryers. Then Dried, like a dryer.
// 'iron-queue' / 'ironed' (James, 2026-12-08): a Dried batch waiting for an iron (roller or hand), with `queue`; then
// Ironing while the iron step runs; Ironed when it's finished, ready for packing.
export type BatchStatus =
  | 'sorting'
  | 'counted'
  | 'treatment'
  | 'wash-queue'
  | 'washing'
  | 'washed'
  | 'dry-queue'
  | 'drying'
  | 'hang-drying'
  | 'dried'
  | 'ready-to-iron'
  | 'iron-queue'
  | 'ironing'
  | 'ironed'
  | 'to-vendor'
  | 'at-vendor'
  | 'packing'
  | 'ready'
  | 'rejoined'
  | 'split';

// A batch waiting for a machine (James, 2026-12-07): saved on the batch while it's at Wash queue (later Dry queue),
// and used to fill in the wash step's form when it starts. A machine's queue = its batches at that status, oldest first.
// kind 'pack' (James, 2026-12-09): the one shared packing queue, no machine (machineId ''); the batch is at Packing.
export interface BatchQueue {
  kind: 'wash' | 'dry' | 'iron' | 'pack';
  machineId: string; // The machine ('' for the packing queue). Was equipmentId before 2026-12-12
  from?: BatchStatus | null; // The status it was queued from, to go back to when taken out (packing queue)
  machineProgram: string; // The machine's own program (cycle), by name, or ''
  washProgramId: string | null; // Our wash recipe
  products: ProductAmount[]; // In total for the loads (the recipe's per-load amounts × loads, changeable)
  loads: number;
  queuedAt: string; // ISO date-time
  // Its place in the machine's queue, lowest first (James, 2026-12-08: the order can be changed). Set to the time it
  // joined the queue, so it starts at the end; moving it up or down swaps it with the next one.
  position?: number;
  queuedBy?: CreatedBy | null;
}

// Why items were split off into a sub-batch
// 'rewash' (James, 2026-12-09): items to wash again; the sub-batch starts at Counted, ready for a wash queue
export type SubBatchReason = 'stain-treatment' | 'rewash' | 'hang-drying' | 'outsourcing' | 'other';

export type BatchColour = 'whites' | 'lights' | 'colours' | 'darks' | 'mixed';

// One kind of item in the batch, e.g. Superking Duvet Cover × 2, optionally grouped by room
export interface BatchItemLine {
  id: string;
  itemId: string;
  size?: ItemSize | null;
  quantity: number;
  group?: string; // e.g. "Master Bedroom"; lines with the same group are shown together
  description?: string; // Optional, about these items (James, 2026-12-14), e.g. "Blue silk, pearl buttons"
  serviceIds: string[]; // Per-item services for this line (ironing, stain treatment…), charged on the quantity
  // Services this line gets that are charged with the load (e.g. Wash & Dry): the batch charges them on its loads or
  // kg, or per item when the batch is charged per item (Phase 8b, 2026-11-20). Not set on lines added before.
  loadServiceIds?: string[];
}

// A service charged on the whole batch. The quantity follows the batch: per load → loads, per kg → weight,
// per batch → 1. Per-item services go on the item lines instead.
export interface BatchService {
  serviceId: string;
  unit: PricingUnit;
}

// How the batch's in-the-load services are charged (Phase 8b): on its loads, its weight, or per item (e.g. a crew's
// laundry), chosen by the person entering the batch
export type BatchChargeBy = 'load' | 'kg' | 'item';

// How a work order's laundry is processed: "B2 Twin Bedroom". Stored in 'batches'. Bags are how laundry arrives,
// batches how it's processed (they may or may not match one to one).
export interface Batch {
  id: string;
  workOrderId: string;
  clientId: string; // Copied from the work order, so lists can show and filter without loading it
  clientJobId: string;
  number: number; // Within the work order: B1, B2… Set automatically. A sub-batch has its main batch's number
  name: string;

  // Sub-batches: items split off a main batch (B1.1, B1.2…). Always one level: a sub-batch split from another
  // sub-batch still belongs to the main batch, and records which one it came from.
  // An item is only ever in one place: moving items takes them off where they were.
  parentBatchId?: string | null; // Set on a sub-batch: its main batch
  subNumber?: number | null; // B1.2 → 2
  splitFromId?: string | null; // The sub-batch it was split from, if any
  reason?: SubBatchReason | null;
  lastSubNumber?: number; // On a main batch: last sub-batch number used
  status: BatchStatus;
  // Checked back in from a vendor (James, 2026-12-14), and whether it needs our ironing: that answer goes before its
  // services' (see needsIroning). Cleared when it's washed or dried again.
  backFromVendor?: { ironing: boolean } | null;
  returnedLines?: BatchItemLine[]; // On a sub-batch: what has gone back to its main batch, kept as history (2026-12-14)
  queue?: BatchQueue | null; // While at Wash queue / Dry queue (James, 2026-12-07)
  colour?: BatchColour | null;
  bagNumbers: number[]; // The work order's bags it came from, e.g. [1, 2] = "Villa Sol 1/3" and "2/3"
  loads?: number | null; // Size, for per-load services and choosing machines
  weightKg?: number | null; // For per-kg services
  tag?: string; // Net or tag number when it shares a machine with other batches
  packageLabelId?: string | null; // The package label design its packages print with (James, 2026-11-30); missing = the Default
  stainLabelId?: string | null; // The stained label design its stain packages print with (James, 2026-12-02); missing = the Default
  itemLines: BatchItemLine[];
  chargeBy?: BatchChargeBy; // Not set = by load
  extraServices?: BatchService[]; // Added to the batch by hand (e.g. a per-batch charge), not from its items
  // Worked out, never edited directly (Phase 8b): the lines' in-the-load services charged per load or kg (none when
  // charged per item, or on a sub-batch, whose items are washed in the main batch's loads), then the extras
  services: BatchService[];
  itemIds: string[]; // The items in `itemLines`, kept up to date automatically so they can be searched
  serviceIds: string[]; // Every service in `services` and on the item lines, kept up to date automatically
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
