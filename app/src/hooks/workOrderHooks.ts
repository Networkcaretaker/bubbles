import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChargeLine, Logistics } from '../types/work_order_interface';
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

  // Change Collection / Delivery / Both: its trips are added or removed to match (9b)
  useSetLogistics() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, logistics }: { id: string; logistics: Logistics }) => workOrderService.setLogistics(id, logistics),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['logistics'] });
        return queryClient.invalidateQueries({ queryKey: ['work-orders'] });
      },
    });
  },

  // Confirm or change the work order's charge lines
  useSaveCharges() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, lines }: { id: string; lines: ChargeLine[] }) => workOrderService.saveCharges(id, lines),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['work-orders'] }),
    });
  },

  // Work orders not handed back yet (for counts such as the Clients table). Refreshes after any work order change.
  useActive(options: { enabled?: boolean } = {}) {
    return useQuery({ queryKey: ['work-orders', 'active'], queryFn: () => workOrderService.getActive(), enabled: options.enabled ?? true });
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
