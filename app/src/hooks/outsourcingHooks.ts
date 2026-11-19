import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { outsourcingService } from '../services/outsourcing_service';
import type { NewOutsourcing } from '../services/outsourcing_service';
import type { VendorInvoice } from '../types/outsourcing_interface';
import type { VendorPaymentMethod } from '../types/vendor_interface';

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

  useForWorkOrder(workOrderId: string | undefined) {
    return useQuery({ queryKey: ['outsourcing', 'work-order', workOrderId ?? ''], queryFn: () => outsourcingService.getForWorkOrder(workOrderId as string), enabled: Boolean(workOrderId) });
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

  useSetInvoice() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, invoice }: { id: string; invoice: VendorInvoice | null }) => outsourcingService.setInvoice(id, invoice),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['outsourcing'] }),
    });
  },

  useMarkPaid() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, paymentMethod, paidDate }: { id: string; paymentMethod: VendorPaymentMethod | null; paidDate?: string }) => outsourcingService.markPaid(id, paymentMethod, paidDate),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['outsourcing'] }),
    });
  },

  useCheck() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => outsourcingService.check(id), onSuccess: () => refreshAll(queryClient) });
  },
};
