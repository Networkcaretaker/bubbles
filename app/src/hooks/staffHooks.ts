import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { staffService } from '../services/staff_service';
import type { StaffPrivate } from '../types/staff_interface';
import { byName, staffForUser, withNames } from '../functions/staff_functions';
import { userHooks } from './userHooks';
import { useAuthStore } from '../stores/authStore';

export const staffHooks = {
  ...createCrudHooks('staff', staffService),

  // A staff member's private details (only for managers and the staff member; others get an error)
  usePrivate(id: string | undefined, enabled = true) {
    return useQuery({
      queryKey: ['staff', id ?? '', 'private'],
      queryFn: () => staffService.getPrivate(id as string),
      enabled: Boolean(id) && enabled,
      retry: false,
    });
  },

  useSavePrivate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ id, details }: { id: string; details: StaffPrivate }) => staffService.savePrivate(id, details),
      onSuccess: (_, { id }) => queryClient.invalidateQueries({ queryKey: ['staff', id, 'private'] }),
    });
  },

  // Staff with their name, phone and email from their user record (A–Z), for lists, the Timeclock and Hours
  useNamed() {
    const staff = staffHooks.useList();
    const users = userHooks.useList();
    const data = staff.data && users.data ? withNames(staff.data, users.data).sort(byName) : undefined;
    return {
      data,
      isLoading: staff.isLoading || users.isLoading,
      error: staff.error ?? users.error,
      refetch: () => Promise.all([staff.refetch(), users.refetch()]),
    };
  },

  // One staff member, named
  useOneNamed(id: string | undefined) {
    const named = staffHooks.useNamed();
    return { ...named, data: named.data?.find((member) => member.id === id) };
  },

  // The staff member linked to my login, if any
  useMe() {
    const uid = useAuthStore((state) => state.user?.uid);
    const named = staffHooks.useNamed();
    return { ...named, data: staffForUser(named.data, uid) };
  },
};
