import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeStorage } from './settingsStore';

// How each list is shown: the usual cards, a grid of small tiles, or a table (desktop only)
export type ListView = 'cards' | 'tiles' | 'table';

// The choice per list (e.g. "users"), saved on this device so the list opens the same way next time
interface ListViewState {
  views: Record<string, ListView>;
  setView: (list: string, view: ListView) => void;
}

export const useListViewStore = create<ListViewState>()(
  persist(
    (set) => ({
      views: {},
      setView: (list, view) => set((state) => ({ views: { ...state.views, [list]: view } })),
    }),
    { name: 'bubbles-list-views', storage: safeStorage },
  ),
);
