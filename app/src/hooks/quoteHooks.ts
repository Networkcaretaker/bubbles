import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { quoteService } from '../services/quote_service';
import type { QuoteValues } from '../services/quote_service';
import type { Quote, QuoteStatus } from '../types/quote_interface';
import { applyingQuotes } from '../functions/quote_functions';

const KEY = ['quotes'] as const;
const NONE: Quote[] = [];

// Quotes (Phase 8e). Any change refreshes every quote list.
export const quoteHooks = {
  useList() {
    return useQuery({ queryKey: KEY, queryFn: quoteService.getAll });
  },
  useOne(id: string | undefined) {
    return useQuery({ queryKey: [...KEY, id ?? ''], queryFn: () => quoteService.getOne(id as string), enabled: Boolean(id) });
  },
  useForClient(clientId: string | undefined) {
    return useQuery({ queryKey: [...KEY, 'client', clientId ?? ''], queryFn: () => quoteService.getForClient(clientId as string), enabled: Boolean(clientId) });
  },
  // The quotes that price a work order today, nearest first (Phase 8f)
  useApplying(order: { id: string; clientId: string; clientJobId: string } | undefined) {
    const { data } = quoteHooks.useForClient(order?.clientId);
    const id = order?.id;
    const clientId = order?.clientId;
    const clientJobId = order?.clientJobId;
    return useMemo(() => (data && id && clientId && clientJobId ? applyingQuotes(data, { id, clientId, clientJobId }) : NONE), [data, id, clientId, clientJobId]);
  },
  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (values: QuoteValues) => quoteService.create(values), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
  },
  useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, values }: { id: string; values: QuoteValues }) => quoteService.update(id, values),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    });
  },
  useSetStatus() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, status }: { id: string; status: QuoteStatus }) => quoteService.setStatus(id, status),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    });
  },
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => quoteService.remove(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
  },
};
