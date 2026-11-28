import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { IconButton } from './IconButton';

export interface MenuOption {
  key: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  checked?: boolean; // For a pick-one menu (e.g. the view switcher): shows a tick on the current choice
}

interface MenuButtonProps {
  icon: LucideIcon;
  label: string; // Tooltip and screen-reader name of the button
  menuLabel: string;
  options: MenuOption[];
  active?: boolean; // Highlight the button, e.g. while a form it opened is showing
  radio?: boolean; // The options are a pick-one choice (shows ticks)
}

// A header button that opens a small menu underneath, e.g. + → "New client" / "Walk-in".
// Closes on a choice, a click or tap outside, or Escape.
export function MenuButton({ icon, label, menuLabel, options, active = false, radio = false }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={wrapper} className="relative">
      <IconButton
        icon={icon}
        label={label}
        active={open || active}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div
          role="menu"
          aria-label={menuLabel}
          className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-md border border-accent-500 bg-brand-900 py-1 shadow-lg"
        >
          {options.map(({ key, label: optionLabel, icon: Icon, onSelect, checked }) => (
            <button
              key={key}
              type="button"
              role={radio ? 'menuitemradio' : 'menuitem'}
              aria-checked={radio ? Boolean(checked) : undefined}
              onClick={() => {
                onSelect();
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                checked ? 'bg-accent-600/40 text-accent-50' : 'text-accent-200 hover:bg-accent-700/50 hover:text-accent-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{optionLabel}</span>
              {checked && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
