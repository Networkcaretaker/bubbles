import { useMemo, useState } from 'react';
import { batchHooks } from './batchHooks';
import { itemHooks } from './catalogHooks';
import { setToBatchLines } from '../functions/item_set_functions';
import type { Batch, BatchColour } from '../types/batch_interface';
import type { ItemSetLine } from '../types/item_set_interface';

// A batch to make: name, colour, bags and (from a batch set) its items
export interface BatchToAdd {
  name: string;
  colour: BatchColour | null;
  bagNumbers: number[];
  lines?: ItemSetLine[];
}

export interface AddBatchesResult {
  made: Batch[]; // In order; fewer than asked when one failed
  failed: boolean;
  missing: number; // Item lines left out because their item was deleted
}

// Makes batches on a work order one at a time, so they're numbered in order (B1, B2…), each with its items already
// counted (the items' usual services, as when an item set is added). Used by the admin's Add from a batch set and the
// laundry app's Inspection (James, 2026-12-12). If one fails it stops: the error message is shown automatically, and
// the ones already made are returned.
export function useAddBatches() {
  const createBatch = batchHooks.useCreate();
  const addLines = batchHooks.useAddItemLines();
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const [busy, setBusy] = useState(false);

  const add = async (workOrderId: string, batches: BatchToAdd[]): Promise<AddBatchesResult> => {
    setBusy(true);
    const made: Batch[] = [];
    let missing = 0;
    try {
      for (const batch of batches) {
        const created = await createBatch.mutateAsync({ workOrderId, name: batch.name, colour: batch.colour, bagNumbers: batch.bagNumbers, tag: '', loads: null, weightKg: null });
        made.push(created);
        const { lines, missing: gone } = setToBatchLines({ lines: batch.lines ?? [] }, itemById, '');
        missing += gone;
        if (lines.length) await addLines.mutateAsync({ batchId: created.id, lines });
      }
    } catch {
      return { made, failed: true, missing };
    } finally {
      setBusy(false);
    }
    return { made, failed: false, missing };
  };

  return { add, busy };
}
