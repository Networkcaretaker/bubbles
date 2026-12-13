import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { supplierService } from '../services/supplier_service';

export const supplierHooks = {
  ...createCrudHooks('suppliers', supplierService),

  // Deleting a supplier also unlinks its contacts, so refresh both
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: supplierService.remove,
      onSuccess: (_result, id) => {
        queryClient.removeQueries({ queryKey: ['suppliers', id] });
        queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        return queryClient.invalidateQueries({ queryKey: ['contacts'] });
      },
    });
  },
};
