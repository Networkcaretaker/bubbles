import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { batchService } from '../services/batch_service';
import type { BatchItemLine, BatchService } from '../types/batch_interface';

const crud = createCrudHooks('batches', batchService);

// Batches change their work order's status (Processing / Ready), so refresh both
const refresh = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: ['work-orders'] });
  return queryClient.invalidateQueries({ queryKey: ['batches'] });
};

export const batchHooks = {
  ...crud,

  // One work order's batches, B1 first. Refreshes automatically after any batch change.
  useForWorkOrder(workOrderId: string | undefined) {
    return useQuery({
      queryKey: ['batches', 'work-order', workOrderId ?? ''],
      queryFn: () => batchService.getForWorkOrder(workOrderId as string),
      enabled: Boolean(workOrderId),
    });
  },

  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: batchService.create, onSuccess: () => refresh(queryClient) });
  },

  useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: Parameters<typeof batchService.update>[1] }) => batchService.update(id, changes),
      onSuccess: (batch) => {
        queryClient.setQueryData(crud.keys.one(batch.id), batch);
        return refresh(queryClient);
      },
    });
  },

  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: batchService.remove,
      onSuccess: (_result, id) => {
        queryClient.removeQueries({ queryKey: crud.keys.one(id) });
        return refresh(queryClient);
      },
    });
  },

  // Item lines: add, change, remove (each one a transaction)
  useAddItemLine() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, line, batchServices }: { batchId: string; line: Omit<BatchItemLine, 'id'>; batchServices?: BatchService[] }) =>
        batchService.addItemLine(batchId, line, batchServices),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['batches'] }),
    });
  },

  useUpdateItemLine() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, lineId, changes }: { batchId: string; lineId: string; changes: Partial<Omit<BatchItemLine, 'id'>> }) =>
        batchService.updateItemLine(batchId, lineId, changes),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['batches'] }),
    });
  },

  useRemoveItemLine() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, lineId }: { batchId: string; lineId: string }) => batchService.removeItemLine(batchId, lineId),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['batches'] }),
    });
  },
};
