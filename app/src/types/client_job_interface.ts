import type { Address, CreatedBy, Timestamp } from './shared_interface';
import type { JobType } from './client_interface';
import type { ItemCategory } from './item_interface';
import type { Note } from './note_interface';

// pending = a new job waiting for its first work order (e.g. quoted, 8h); that work order makes it active
// active = has an active work order; silent = in use but no active work order right now (James, 2026-11-24: set by
// hand for now, the app will set active / silent from the work orders later); pending = new, waiting for its first
// work order; inactive = no longer used
export type ClientJobStatus = 'active' | 'silent' | 'pending' | 'inactive';

// How carefully to look for stains: basic = very bad stains only, detailed = every stain (yacht-style)
export type InspectionLevel = 'basic' | 'standard' | 'detailed';

// This job's own wash program for one item category, instead of the category's default
export interface WashProgramOverride {
  category: ItemCategory;
  washProgramId: string;
}

// A client's yacht, property, club etc. Stored in the 'client-jobs' collection.
// Work orders are booked against these.
export interface ClientJob {
  id: string;
  name: string;
  jobType: JobType;
  status: ClientJobStatus;
  clientId?: string | null; // null when not linked to a client
  address?: Address; // Villa address, or marina/berth for a yacht
  deliveryZoneId?: string | null; // Usual delivery zone (Phase 9a): its trips are charged at this zone's price

  // Standing instructions: what staff used to keep in their heads, shown wherever the job's laundry is handled.
  // Not set on jobs added before 2026-11-15 (new jobs get NEW_CLIENT_JOB_DEFAULTS).
  turnaroundDays?: number | null; // Usual turnaround; fills in a work order's due date
  inspectionLevel?: InspectionLevel;
  keepBagsSeparate?: boolean;
  washProgramOverrides?: WashProgramOverride[];
  washProgramIds?: string[]; // The programs in `washProgramOverrides`, kept up to date automatically so they can be searched
  packingStyle?: string; // e.g. "Bed sets, towels by size" (a hint, not enforced)
  instructions?: string; // One agreed text, e.g. "Fold towels in threes. Gate code 4471."

  notes?: Note[]; // Comments and history. Older records may still have a plain text here; asNoteList() handles both
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
