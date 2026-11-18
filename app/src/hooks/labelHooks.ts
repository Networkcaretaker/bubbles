import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { labelService } from '../services/label_service';
import type { LabelDesignChanges } from '../services/label_service';
import type { LabelKind } from '../types/label_interface';

const KEY = ['label-designs'] as const;

export const labelHooks = {
  // All three kinds of label (saved, or their defaults)
  useList() {
    return useQuery({ queryKey: KEY, queryFn: labelService.getAll });
  },

  useOne(kind: LabelKind | undefined) {
    return useQuery({ queryKey: [...KEY, kind ?? ''], queryFn: () => labelService.getOne(kind as LabelKind), enabled: Boolean(kind) });
  },

  useSave() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ kind, changes }: { kind: LabelKind; changes: LabelDesignChanges }) => labelService.save(kind, changes),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    });
  },

  useReset() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (kind: LabelKind) => labelService.reset(kind), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
  },
};
