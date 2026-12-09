import { batchHooks } from '../../../hooks/batchHooks';
import { batchLabel } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';

// Complete (James, 2026-12-09): the batch is packed, so it's Ready and leaves the packing queue. The work order goes
// Ready when all its batches are. Asks first, and says so when it has no packages yet.
export function useCompletePacking() {
  const update = batchHooks.useUpdate();
  const complete = async (batch: Batch, packages: number): Promise<boolean> => {
    const name = batchLabel(batch);
    const confirmed = await confirmDialog({
      title: `${name} packed?`,
      message: packages ? `${plural(packages, 'package')}. ${name} will be Ready.` : `${name} has no packages yet, so no labels. Mark it Ready anyway?`,
      confirmLabel: 'Ready',
    });
    if (!confirmed) return false;
    try {
      await update.mutateAsync({ id: batch.id, changes: { status: 'ready', queue: null } });
    } catch {
      return false; // The error message is shown automatically
    }
    toast.success(`${name} is Ready`);
    return true;
  };
  return { complete, busy: update.isPending };
}
