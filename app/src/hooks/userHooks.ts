import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { userService } from '../services/user_service';
import { useAuthStore } from '../stores/authStore';

export const userHooks = {
  ...createCrudHooks('users', userService),

  // Adds a user and their login (use instead of useCreate)
  useAddUser() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: userService.createWithLogin,
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    });
  },
};

// The signed-in person's user record (name, role, permissions)
export function useCurrentUser() {
  const uid = useAuthStore((state) => state.user?.uid);
  return userHooks.useOne(uid);
}

// The signed-in user as "who did it" on a record (e.g. a work order's receivedBy). In the admin app it's always the
// user; the Laundry app records the staff member and the Client app the client (James 2026-12-10).
export function useCurrentUserRef(): { userId: string; name: string } | null {
  const uid = useAuthStore((state) => state.user?.uid);
  const displayName = useAuthStore((state) => state.displayName);
  const { data: me } = useCurrentUser();
  if (!uid) return null;
  return { userId: uid, name: me?.name || displayName || 'Admin' };
}
