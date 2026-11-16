import { useQuery } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { workOrderService } from '../services/work_order_service';

export const workOrderHooks = {
  ...createCrudHooks('work-orders', workOrderService),

  // One client's work orders (all its jobs). Refreshes automatically after any work order change.
  useForClient(clientId: string | undefined) {
    return useQuery({
      queryKey: ['work-orders', 'client', clientId ?? ''],
      queryFn: () => workOrderService.getForClient(clientId as string),
      enabled: Boolean(clientId),
    });
  },

  // One Client Job's work orders
  useForClientJob(clientJobId: string | undefined) {
    return useQuery({
      queryKey: ['work-orders', 'client-job', clientJobId ?? ''],
      queryFn: () => workOrderService.getForClientJob(clientJobId as string),
      enabled: Boolean(clientJobId),
    });
  },
};
