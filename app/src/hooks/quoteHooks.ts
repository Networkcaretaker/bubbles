import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { quoteService } from '../services/quote_service';
import type { QuoteValues } from '../services/quote_service';
import type { QuoteStatus } from '../types/quote_interface';

const KEY = ['quotes'] as const;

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
