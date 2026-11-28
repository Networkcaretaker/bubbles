import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeStorage } from './settingsStore';

// How each list is shown: the usual cards, a grid of small tiles, or a table (desktop only)
export type ListView = 'cards' | 'tiles' | 'table';

// Per list (e.g. "users"), saved on this device so the list opens the same way next time:
// the view, and the table columns that have been hidden (hidden, not shown, so a column added later appears)
interface ListViewState {
  views: Record<string, ListView>;
  hiddenColumns: Record<string, string[]>;
  setView: (list: string, view: ListView) => void;
  toggleColumn: (list: string, column: string) => void;
}

export const useListViewStore = create<ListViewState>()(
  persist(
    (set) => ({
      views: {},
      hiddenColumns: {},
      setView: (list, view) => set((state) => ({ views: { ...state.views, [list]: view } })),
      toggleColumn: (list, column) =>
        set((state) => {
          const hidden = state.hiddenColumns[list] ?? [];
          const next = hidden.includes(column) ? hidden.filter((key) => key !== column) : [...hidden, column];
          return { hiddenColumns: { ...state.hiddenColumns, [list]: next } };
        }),
    }),
    { name: 'bubbles-list-views', storage: safeStorage },
  ),
);
