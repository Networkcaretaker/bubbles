import { LayoutGrid, Rows3, Table2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ListView } from '../../stores/listViewStore';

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

// Header buttons to switch a list between cards, tiles and table (see hooks/useListView)
export function ViewSwitcher({ view, views, onChange }: ViewSwitcherProps) {
  const options = VIEW_OPTIONS.filter((option) => views.includes(option.view));
  if (options.length < 2) return null;

  return (
    <div role="group" aria-label="Show as" className="flex rounded-md bg-accent-800/50">
      {options.map(({ view: option, label, icon: Icon }) => {
        const active = option === view;
        return (
          <button
            key={option}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`rounded-md p-2 transition-colors ${
              active ? 'bg-accent-600/60 text-accent-50' : 'text-accent-400 hover:bg-accent-700/50 hover:text-accent-200'
            }`}
          >
            <Icon className="h-5 w-5" />
          </button>
        );
      })}
    </div>
  );
}
