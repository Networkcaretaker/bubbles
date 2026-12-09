import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { batchService } from '../services/batch_service';
import type { Batch, BatchItemLine, BatchStatus, SubBatchReason } from '../types/batch_interface';
import type { LineMove } from '../functions/batch_functions';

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

  // Batches not Ready yet, every work order's (Laundry app → Batches). Refreshes automatically after any batch change.
  useActive(options: { enabled?: boolean } = {}) {
    return useQuery({ queryKey: ['batches', 'active'], queryFn: () => batchService.getActive(), enabled: options.enabled ?? true });
  },

  // Every batch still at Sorting (Inspection). Refreshes automatically after any batch change.
  useSorting(options: { enabled?: boolean } = {}) {
    return useQuery({ queryKey: ['batches', 'status', 'sorting'], queryFn: () => batchService.getSorting(), enabled: options.enabled ?? true });
  },

  // Every batch at one status (Inspection → Counted, Outsourcing). Refreshes automatically after any batch change.
  useWithStatus(status: BatchStatus, options: { enabled?: boolean } = {}) {
    return useQuery({ queryKey: ['batches', 'status', status], queryFn: () => batchService.getWithStatus(status), enabled: options.enabled ?? true });
  },

  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: batchService.create, onSuccess: () => refresh(queryClient) });
  },

  // Into a machine's queue, and out again (James, 2026-12-07)
  useAddToQueue() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, queue }: { batchId: string; queue: Parameters<typeof batchService.addToQueue>[1] }) => batchService.addToQueue(batchId, queue),
      onSuccess: () => refresh(queryClient),
    });
  },

  useSwapQueue() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: ({ a, b, positions }: { a: Pick<Batch, 'id' | 'queue'>; b: Pick<Batch, 'id' | 'queue'>; positions?: [number, number] }) => batchService.swapQueue(a, b, positions), onSuccess: () => refresh(queryClient) });
  },

  useMoveQueue() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, move }: { batchId: string; move: Parameters<typeof batchService.moveQueue>[1] }) => batchService.moveQueue(batchId, move),
      onSuccess: () => refresh(queryClient),
    });
  },

  useRemoveFromQueue() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (batch: Pick<Batch, 'id' | 'status'> & Partial<Pick<Batch, 'queue'>>) => batchService.removeFromQueue(batch), onSuccess: () => refresh(queryClient) });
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

  // Copy a previous work order's batches (and expected items) onto a work order with no batches
  useCopyFrom() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ targetOrderId, sourceOrderId }: { targetOrderId: string; sourceOrderId: string }) => batchService.copyFrom(targetOrderId, sourceOrderId),
      onSuccess: () => refresh(queryClient),
    });
  },

  // Sub-batches: split items off (into a new sub-batch), or return them to the main batch
  useSplitOff() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ sourceId, moves, reason, name }: { sourceId: string; moves: LineMove[]; reason: SubBatchReason; name: string }) =>
        batchService.splitOff(sourceId, moves, { reason, name }),
      onSuccess: () => refresh(queryClient),
    });
  },

  useReturnItems() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ subId, moves }: { subId: string; moves: LineMove[] }) => batchService.returnItems(subId, moves),
      onSuccess: () => refresh(queryClient),
    });
  },

  // Item lines: add, change, remove (each one a transaction)
  useAddItemLine() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, line }: { batchId: string; line: Omit<BatchItemLine, 'id'> }) =>
        batchService.addItemLine(batchId, line),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['batches'] }),
    });
  },

  // All of an item set's lines at once
  useAddItemLines() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ batchId, lines }: { batchId: string; lines: Omit<BatchItemLine, 'id'>[] }) => batchService.addItemLines(batchId, lines),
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
