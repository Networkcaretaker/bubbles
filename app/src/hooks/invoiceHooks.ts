import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { invoiceService } from '../services/invoice_service';
import { settingsService } from '../services/settings_service';
import type { InvoiceKind, InvoicingSettings } from '../types/invoice_interface';

const crud = createCrudHooks('invoices', invoiceService);

// Issuing or correcting changes the work order (its invoice link and locked charges)
const refresh = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: ['work-orders'] });
  return queryClient.invalidateQueries({ queryKey: ['invoices'] });
};

export const invoiceHooks = {
  keys: crud.keys,
  useList: crud.useList,
  useOne: crud.useOne,

  useForWorkOrder(workOrderId: string | undefined) {
    return useQuery({
      queryKey: ['invoices', 'work-order', workOrderId ?? ''],
      queryFn: () => invoiceService.getForWorkOrder(workOrderId as string),
      enabled: Boolean(workOrderId),
    });
  },

  useForClient(clientId: string | undefined) {
    return useQuery({
      queryKey: ['invoices', 'client', clientId ?? ''],
      queryFn: () => invoiceService.getForClient(clientId as string),
      enabled: Boolean(clientId),
    });
  },

  useIssue() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ workOrderId, kind }: { workOrderId: string; kind: InvoiceKind }) => invoiceService.issue(workOrderId, kind),
      onSuccess: () => refresh(queryClient),
    });
  },

  useCorrect() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) => invoiceService.correct(id, reason),
      onSuccess: () => refresh(queryClient),
    });
  },
};

export const settingsHooks = {
  useInvoicing() {
    return useQuery({ queryKey: ['settings', 'invoicing'], queryFn: settingsService.getInvoicing });
  },

  useSaveInvoicing() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (values: InvoicingSettings) => settingsService.saveInvoicing(values),
      onSuccess: (saved) => queryClient.setQueryData(['settings', 'invoicing'], saved),
    });
  },
};
