import { useMemo, useState } from 'react';
import { Layers2 } from 'lucide-react';
import { Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { batchHooks } from '../../hooks/batchHooks';
import { batchSetHooks, itemHooks } from '../../hooks/catalogHooks';
import { batchColourLabel } from '../../functions/batch_functions';
import { formatSetLines, setToBatchLines } from '../../functions/item_set_functions';
import { batchesText } from '../../functions/batch_set_functions';
import { toast } from '../../stores/toastStore';
import type { WorkOrder } from '../../types/work_order_interface';

// Work order → Batches → Add from a batch set (James, 2026-12-12): every batch in the set, in order (numbered after
// the order's batches so far), each with the set's items already counted (the items' usual services, as when an item
// set is added to a batch). The batches are copies: changing the set later doesn't change them.
// One batch at a time; if one fails, the ones already made stay and the message says how far it got.
export function AddBatchSet({ order, onDone, onCancel }: { order: WorkOrder; onDone: () => void; onCancel: () => void }) {
  const { data: sets = [] } = batchSetHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const createBatch = batchHooks.useCreate();
  const addLines = batchHooks.useAddItemLines();
  const [setId, setSetId] = useState('');
  const [busy, setBusy] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const offered = sets.filter((set) => set.status === 'active' && set.batches.length > 0);
  const chosen = offered.find((set) => set.id === setId);
  const first = (order.lastBatchNumber ?? 0) + 1;

  const add = async () => {
    if (!chosen) return;
    setBusy(true);
    let made = 0;
    let missing = 0;
    try {
      for (const batch of chosen.batches) {
        const created = await createBatch.mutateAsync({ workOrderId: order.id, name: batch.name, colour: batch.colour, bagNumbers: [], tag: '', loads: null, weightKg: null });
        made += 1;
        const { lines, missing: gone } = setToBatchLines(batch, itemById, '');
        missing += gone;
        if (lines.length) await addLines.mutateAsync({ batchId: created.id, lines });
      }
    } catch {
      // The error message is shown automatically
      setBusy(false);
      if (made) toast.error(`Stopped after ${made} of ${chosen.batches.length} batches. Check the last one, then add the rest with +.`);
      return;
    }
    setBusy(false);
    toast.success(`${batchesText(made)} added from ${chosen.name}${missing ? ` (${missing} deleted ${missing === 1 ? 'item' : 'items'} left out)` : ''}`);
    onDone();
  };

  return (
    <div className="space-y-3 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
      <p className="font-bold text-white">Add from a batch set</p>
      {offered.length === 0 ? (
        <p className="text-sm text-muted-300">No batch sets yet. Add them under Setup → Batch Sets.</p>
      ) : (
        <Select placeholder="Choose a batch set…" options={offered.map((set) => ({ value: set.id, label: `${set.name} (${batchesText(set.batches.length)})` }))} value={setId} onChange={(e) => setSetId(e.target.value)} aria-label="Batch set" />
      )}
      {chosen && (
        <div className="space-y-1 text-sm">
          {chosen.batches.map((batch, index) => (
            <p key={index}>
              <span className="font-bold">{`B${first + index} ${batch.name}`}</span>
              <span className="text-muted-300">
                {batch.colour ? ` · ${batchColourLabel(batch.colour)}` : ''}
                {batch.lines.length ? ` · ${formatSetLines(batch, itemById)}` : ' · no items'}
              </span>
            </p>
          ))}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button icon={Layers2} onClick={add} loading={busy} disabled={!chosen}>
          {chosen ? `Add ${batchesText(chosen.batches.length)}` : 'Add batches'}
        </Button>
      </div>
    </div>
  );
}
