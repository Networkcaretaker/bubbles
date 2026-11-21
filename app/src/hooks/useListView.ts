import { useIsDesktop } from './useMediaQuery';
import { useListViewStore } from '../stores/listViewStore';
import type { ListView } from '../stores/listViewStore';

// The view chosen for a list, remembered on this device. The table is desktop only: on a phone a saved
// "table" shows as cards, without forgetting the choice for the next time the list opens on a big screen.
//   const { view, setView, views } = useListView('users');
//   <ViewSwitcher view={view} views={views} onChange={setView} />
export function useListView(list: string, views: ListView[] = ['cards', 'tiles', 'table']) {
  const isDesktop = useIsDesktop();
  const saved = useListViewStore((state) => state.views[list]);
  const save = useListViewStore((state) => state.setView);

  const available = views.filter((view) => view !== 'table' || isDesktop);
  const view: ListView = saved && available.includes(saved) ? saved : available[0];

  return { view, setView: (next: ListView) => save(list, next), views: available };
}
