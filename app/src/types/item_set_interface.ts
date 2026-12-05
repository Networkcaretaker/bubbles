import type { ItemCategory, ItemSize } from './item_interface';
import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

export type ItemSetStatus = 'active' | 'inactive';

// One item in a set, e.g. Duvet · Super King × 1. Size is null when the item has no sizes.
export interface ItemSetLine {
  itemId: string;
  size: ItemSize | null;
  quantity: number;
}

// A group of items usually sent together, e.g. "Superking Linen Set": Super King Duvet × 1, Super King Fitted Sheet × 1,
// Super King Flat Sheet × 1, Large Pillow Cover × 4. Stored in 'item-sets' (James, 2026-12-05).
// Later, a set can be added to a batch in one go.
export interface ItemSet {
  id: string;
  name: string;
  category: ItemCategory; // Which items the set is chosen from
  status: ItemSetStatus;
  lines: ItemSetLine[];
  itemIds: string[]; // The items in `lines`, kept up to date automatically so they can be searched
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
