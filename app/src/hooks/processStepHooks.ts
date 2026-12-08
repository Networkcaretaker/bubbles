import { useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { sortSteps } from '../functions/process_step_functions';
import { createCrudHooks } from './createCrudHooks';
import { processStepService } from '../services/process_step_service';
import type { NewStep } from '../services/process_step_service';
import type { ProcessStep } from '../types/process_step_interface';
import type { RecordChanges } from '../services/firebase/crud';

const crud = createCrudHooks('process-steps', processStepService);

const RUNNING_KEY = ['process-steps', 'running'] as const;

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
      onSuccess: () => refreshAll(queryClient), // Finishing a wash moves its batches to Washed (2026-12-08)
    });
  },

  // Finish now, or at a given time (e.g. when the next step on the machine starts)
  useFinish() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (args: string | { id: string; endedAt: string }) =>
        typeof args === 'string' ? processStepService.finish(args) : processStepService.finish(args.id, args.endedAt),
      onSuccess: () => refreshAll(queryClient), // A finished wash's batches are Washed (2026-12-08)
    });
  },

  // Steps still running, kept live: when anyone starts or finishes a step, every open board updates by itself
  useRunning() {
    const queryClient = useQueryClient();
    useEffect(() => {
      const unsubscribe = onSnapshot(
        processStepService.runningQuery(),
        (snapshot) => {
          queryClient.setQueryData(RUNNING_KEY, sortSteps(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as ProcessStep)));
        },
        () => queryClient.invalidateQueries({ queryKey: RUNNING_KEY }), // Listener failed: fall back to loading it
      );
      return unsubscribe;
    }, [queryClient]);
    return useQuery({ queryKey: RUNNING_KEY, queryFn: processStepService.getRunning, staleTime: Infinity });
  },

  // Steps that include any of these batches
  useForBatches(batchIds: string[]) {
    const ids = [...batchIds].sort();
    return useQuery({
      queryKey: ['process-steps', 'batches', ids.join(',')],
      queryFn: () => processStepService.getForBatches(ids),
      enabled: ids.length > 0,
    });
  },

  // Every step that used this wash recipe
  useForRecipe(washProgramId: string | undefined) {
    return useQuery({
      queryKey: ['process-steps', 'recipe', washProgramId ?? ''],
      queryFn: () => processStepService.getForRecipe(washProgramId as string),
      enabled: Boolean(washProgramId),
    });
  },
};
