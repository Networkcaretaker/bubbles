import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { deliveryZoneService } from '../services/delivery_zone_service';
import { tripService } from '../services/trip_service';
import type { RecordChanges } from '../services/firebase/crud';
import type { Trip } from '../types/trip_interface';

export const deliveryZoneHooks = createCrudHooks('delivery-zones', deliveryZoneService);

const tripCrud = createCrudHooks('logistics', tripService);

export const tripHooks = {
  ...tripCrud,

  // One work order's trips, collection first
  // Collections not done yet. Refreshes after any trip change.
  usePlannedCollections() {
    return useQuery({ queryKey: ['logistics', 'planned-collections'], queryFn: () => tripService.getPlannedCollections() });
  },

  useForWorkOrder(workOrderId: string | undefined) {
    return useQuery({
      queryKey: ['logistics', 'work-order', workOrderId ?? ''],
      queryFn: () => tripService.getForWorkOrder(workOrderId as string),
      enabled: Boolean(workOrderId),
    });
  },

  // Done (with any payment taken) moves the work order on, so both refresh
  useMarkDone() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, payment }: { id: string; payment: Parameters<typeof tripService.markDone>[1] }) => tripService.markDone(id, payment),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['work-orders'] });
        return queryClient.invalidateQueries({ queryKey: ['logistics'] });
      },
    });
  },

  useReopen() {
    const queryClient = useQueryClient();
    return useMutation({ mutationFn: tripService.reopen, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['logistics'] }) });
  },

  // Saving a delivery's slot can move the work order's due date, so both refresh
  useUpdate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: RecordChanges<Trip> }) => tripService.update(id, changes),
      onSuccess: (trip) => {
        queryClient.setQueryData(tripCrud.keys.one(trip.id), trip);
        queryClient.invalidateQueries({ queryKey: ['work-orders'] });
        return queryClient.invalidateQueries({ queryKey: ['logistics'] });
      },
    });
  },
};
