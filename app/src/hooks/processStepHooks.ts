import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { processStepService } from '../services/process_step_service';
import type { NewStep } from '../services/process_step_service';
import type { ProcessStep } from '../types/process_step_interface';
import type { RecordChanges } from '../services/firebase/crud';

const crud = createCrudHooks('process-steps', processStepService);

// Starting a step moves batches (and so maybe work orders), so refresh all three
const refreshAll = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: ['batches'] });
  queryClient.invalidateQueries({ queryKey: ['work-orders'] });
  return queryClient.invalidateQueries({ queryKey: ['process-steps'] });
};

export const processStepHooks = {
  ...crud,

  // A batch's history. Refreshes automatically after any step change.
  useForBatch(batchId: string | undefined) {
    return useQuery({
      queryKey: ['process-steps', 'batch', batchId ?? ''],
      queryFn: () => processStepService.getForBatch(batchId as string),
      enabled: Boolean(batchId),
    });
  },

  useStart() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: (data: NewStep) => processStepService.start(data), onSuccess: () => refreshAll(queryClient) });
  },

  useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: RecordChanges<ProcessStep> }) => processStepService.update(id, changes),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['process-steps'] }),
    });
  },

  useFinish() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => processStepService.finish(id),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['process-steps'] }),
    });
  },
};
