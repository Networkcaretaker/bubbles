import { useEffect, useRef, useState } from 'react';
import { Check, LayoutGrid, Rows3, Table2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ListView } from '../../stores/listViewStore';
import { IconButton } from './IconButton';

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
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const options = VIEW_OPTIONS.filter((option) => views.includes(option.view));
  const current = options.find((option) => option.view === view) ?? options[0];

  // Close on a click or tap outside, or Escape
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (options.length < 2 || !current) return null;

  return (
    <div ref={wrapper} className="relative">
      <IconButton
        icon={current.icon}
        label={`Show as: ${current.label}`}
        active={open}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div
          role="menu"
          aria-label="Show as"
          className="absolute right-0 top-full z-20 mt-1 w-36 overflow-hidden rounded-md border border-accent-500 bg-brand-900 py-1 shadow-lg"
        >
          {options.map(({ view: option, label, icon: Icon }) => {
            const active = option === view;
            return (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  active ? 'bg-accent-600/40 text-accent-50' : 'text-accent-200 hover:bg-accent-700/50 hover:text-accent-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                {active && <Check className="h-4 w-4" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
