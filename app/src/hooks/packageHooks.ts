import { useQuery } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { packageService } from '../services/package_service';

export const packageHooks = {
  ...createCrudHooks('packages', packageService),

  // A batch's package lines, as packed. Refreshes automatically after any package change.
  useForBatch(batchId: string | undefined) {
    return useQuery({ queryKey: ['packages', 'batch', batchId ?? ''], queryFn: () => packageService.getForBatch(batchId as string), enabled: Boolean(batchId) });
  },

  // A work order's package lines (every batch)
  useForWorkOrder(workOrderId: string | undefined) {
    return useQuery({
      queryKey: ['packages', 'work-order', workOrderId ?? ''],
      queryFn: () => packageService.getForWorkOrder(workOrderId as string),
      enabled: Boolean(workOrderId),
    });
  },
};
