import { create } from 'zustand';
import type { User } from 'firebase/auth';

interface AuthState {
  user: User | null;
  // The login's display name (the user's name). Kept here as well as on `user`, because updating the login
  // changes the same User object and wouldn't re-render anything.
  displayName: string | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  setDisplayName: (name: string | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  displayName: null,
  loading: true,
  setUser: (user) => set({ user, displayName: user?.displayName ?? null }),
  setDisplayName: (displayName) => set({ displayName }),
  setLoading: (loading) => set({ loading }),
}));
