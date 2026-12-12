import type { BatchColour } from './batch_interface';
import type { ItemSetLine } from './item_set_interface';
import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

export type BatchSetStatus = 'active' | 'inactive';

// One batch in a set, e.g. "Master Cabin": Super King Duvet × 1, Super King Fitted Sheet × 1, Pillow Cover × 4.
// Its items are the same kind of lines as an item set's (item + size + how many).
export interface BatchSetBatch {
  name: string;
  colour: BatchColour | null;
  lines: ItemSetLine[];
}

// A saved group of batches usually sent together, e.g. "5 cabin motor yacht": Master Cabin, VIP Cabin, Twin Port
// Cabin, Twin Stbd Cabin, Double Cabin, each with its items. A set can hold one batch or several. Adding a set to a
// work order makes all its batches with their items in one go (James, 2026-12-12). Stored in 'batch-sets'.
export interface BatchSet {
  id: string;
  name: string;
  status: BatchSetStatus;
  batches: BatchSetBatch[];
  itemIds: string[]; // The items in all its batches, kept up to date automatically (search, delete protection)
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
