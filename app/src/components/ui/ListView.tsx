import { LayoutGrid, Rows3, Table2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ListView } from '../../stores/listViewStore';
import { MenuButton } from './MenuButton';

const VIEW_OPTIONS: { view: ListView; label: string; icon: LucideIcon }[] = [
  { view: 'cards', label: 'Cards', icon: Rows3 },
  { view: 'tiles', label: 'Tiles', icon: LayoutGrid },
  { view: 'table', label: 'Table', icon: Table2 },
];

interface ViewSwitcherProps {
  view: ListView;
  views: ListView[]; // From useListView: the table is left out on phones
  onChange: (view: ListView) => void;
}

// One header button (showing the current view) that opens a menu to switch between cards, tiles and table
// (see hooks/useListView)
export function ViewSwitcher({ view, views, onChange }: ViewSwitcherProps) {
  const options = VIEW_OPTIONS.filter((option) => views.includes(option.view));
  const current = options.find((option) => option.view === view) ?? options[0];

  if (options.length < 2 || !current) return null;

  return (
    <MenuButton
      icon={current.icon}
      label={`Show as: ${current.label}`}
      menuLabel="Show as"
      radio
      options={options.map((option) => ({
        key: option.view,
        label: option.label,
        icon: option.icon,
        checked: option.view === view,
        onSelect: () => onChange(option.view),
      }))}
    />
  );
}
