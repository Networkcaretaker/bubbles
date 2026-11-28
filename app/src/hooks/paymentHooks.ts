import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { paymentService } from '../services/payment_service';
import type { PaymentInput } from '../services/payment_service';
import type { PaymentMethod } from '../types/payment_interface';

const crud = createCrudHooks('payments', paymentService);

// A payment changes its invoices' amounts paid, and a driver's payment its trip
const refresh = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: ['invoices'] });
  queryClient.invalidateQueries({ queryKey: ['logistics'] });
  return queryClient.invalidateQueries({ queryKey: ['payments'] });
};

export const paymentHooks = {
  keys: crud.keys,
  useList: crud.useList,
  useOne: crud.useOne,

  useForClient(clientId: string | undefined) {
    return useQuery({
      queryKey: ['payments', 'client', clientId ?? ''],
      queryFn: () => paymentService.getForClient(clientId as string),
      enabled: Boolean(clientId),
    });
  },

  useForInvoice(invoiceId: string | undefined) {
    return useQuery({
      queryKey: ['payments', 'invoice', invoiceId ?? ''],
      queryFn: () => paymentService.getForInvoice(invoiceId as string),
      enabled: Boolean(invoiceId),
    });
  },

  useRecord() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (input: PaymentInput) => paymentService.record(input), onSuccess: () => refresh(queryClient) });
  },

  useRefund() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (input: { clientId: string; invoiceId: string; amount: number; method: PaymentMethod; note: string }) => paymentService.refund(input),
      onSuccess: () => refresh(queryClient),
    });
  },

  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: paymentService.remove, onSuccess: () => refresh(queryClient) });
  },
};
