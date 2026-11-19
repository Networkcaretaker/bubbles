import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { outsourcingService } from '../services/outsourcing_service';
import type { NewOutsourcing } from '../services/outsourcing_service';

const crud = createCrudHooks('outsourcing', outsourcingService);

// Sending and checking in move the batch (and maybe its work order), so refresh all three
const refreshAll = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: ['batches'] });
  queryClient.invalidateQueries({ queryKey: ['work-orders'] });
  return queryClient.invalidateQueries({ queryKey: ['outsourcing'] });
};

export const outsourcingHooks = {
  ...crud,

  useForBatch(batchId: string | undefined) {
    return useQuery({ queryKey: ['outsourcing', 'batch', batchId ?? ''], queryFn: () => outsourcingService.getForBatch(batchId as string), enabled: Boolean(batchId) });
  },

  useForVendor(vendorId: string | undefined) {
    return useQuery({ queryKey: ['outsourcing', 'vendor', vendorId ?? ''], queryFn: () => outsourcingService.getForVendor(vendorId as string), enabled: Boolean(vendorId) });
  },

  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (data: NewOutsourcing) => outsourcingService.create(data), onSuccess: () => refreshAll(queryClient) });
  },

  useSend() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: ({ id, sentDate }: { id: string; sentDate?: string }) => outsourcingService.send(id, sentDate), onSuccess: () => refreshAll(queryClient) });
  },

  useMarkReturned() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, returnedCount, returnedDate }: { id: string; returnedCount: number; returnedDate?: string }) => outsourcingService.markReturned(id, returnedCount, returnedDate),
      onSuccess: () => refreshAll(queryClient),
    });
  },

  useCheck() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => outsourcingService.check(id), onSuccess: () => refreshAll(queryClient) });
  },
};
