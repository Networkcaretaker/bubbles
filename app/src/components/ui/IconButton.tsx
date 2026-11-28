import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string; // Shown as a tooltip and read by screen readers
  active?: boolean;
  dot?: boolean; // A small dot in the corner, e.g. filters applied while the filter panel is closed
}

export function IconButton({ icon: Icon, label, active = false, dot = false, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`relative rounded-md p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? 'bg-accent-600/60 text-accent-50'
          : 'bg-accent-800/50 text-accent-400 hover:bg-accent-700/50 hover:text-accent-200'
      } ${className}`}
      {...props}
    >
      <Icon className="h-5 w-5" />
      {dot && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent-300" />}
    </button>
  );
}
