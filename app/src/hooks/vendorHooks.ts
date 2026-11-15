import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { vendorService } from '../services/vendor_service';

export const vendorHooks = {
  ...createCrudHooks('vendors', vendorService),

  // Deleting a vendor also unlinks its contacts, so refresh both
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: vendorService.remove,
      onSuccess: (_result, id) => {
        queryClient.removeQueries({ queryKey: ['vendors', id] });
        queryClient.invalidateQueries({ queryKey: ['vendors'] });
        return queryClient.invalidateQueries({ queryKey: ['contacts'] });
      },
    });
  },
};
