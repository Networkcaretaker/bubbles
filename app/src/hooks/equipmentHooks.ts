import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { equipmentService } from '../services/equipment_service';
import type { EquipmentAutoRun } from '../types/equipment_interface';

export const equipmentHooks = {
  ...createCrudHooks('equipment', equipmentService),

  // Auto Run on a washer: on (who and when) or off (null, with why)
  useSetAutoRun() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, autoRun, reason }: { id: string; autoRun: EquipmentAutoRun | null; reason?: string }) => equipmentService.setAutoRun(id, autoRun, reason),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['equipment'] }),
    });
  },
};
