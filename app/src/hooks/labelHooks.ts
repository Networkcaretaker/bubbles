import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { labelService } from '../services/label_service';
import type { LabelDesignChanges } from '../services/label_service';
import type { LabelDesign, LabelKind } from '../types/label_interface';

const KEY = ['label-designs'] as const;
const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: KEY });

export const labelHooks = {
  // Every design: built-ins (saved, or their defaults) and your own
  useList() {
    return useQuery({ queryKey: KEY, queryFn: labelService.getAll });
  },

  useOne(id: string | undefined) {
    return useQuery({ queryKey: [...KEY, id ?? ''], queryFn: () => labelService.getOne(id as string), enabled: Boolean(id) });
  },

  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (data: { name: string; kind: LabelKind } & Partial<Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines' | 'logoId' | 'qrCodeId' | 'imageWidthMm' | 'description'>>) => labelService.create(data),
      onSuccess: () => refresh(queryClient),
    });
  },

  useSave() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: LabelDesignChanges }) => labelService.save(id, changes),
      onSuccess: () => refresh(queryClient),
    });
  },

  useReset() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => labelService.reset(id), onSuccess: () => refresh(queryClient) });
  },

  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => labelService.remove(id), onSuccess: () => refresh(queryClient) });
  },

  useSetDefault() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (id: string) => labelService.setDefault(id), onSuccess: () => refresh(queryClient) });
  },
};
