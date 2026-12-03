import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

// redBlack: black with red text (the Developer role, James 2026-12-03); not offered for added roles
export type BadgeTone = 'accent' | 'brand' | 'success' | 'warning' | 'danger' | 'muted' | 'purple' | 'redBlack';

// Full class names written out so Tailwind includes them
const toneClasses: Record<BadgeTone, string> = {
  accent: 'bg-accent-800 text-accent-300',
  brand: 'bg-brand-500/30 text-brand-200',
  success: 'bg-success-500/20 text-success-400',
  warning: 'bg-warning-500/20 text-warning-400',
  danger: 'bg-danger-500/20 text-danger-400',
  muted: 'bg-muted-500/20 text-muted-300',
  purple: 'bg-purple-500/20 text-purple-400',
  redBlack: 'bg-black text-danger-500',
};

// Small coloured label for statuses, roles and types
export function Badge({ tone = 'accent', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-block shrink-0 rounded px-2 py-0.5 text-xs font-medium ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

const avatarSizes = {
  sm: 'h-6 w-6 text-xs',
  md: 'h-12 w-12 text-2xl',
};

// Round initial, e.g. "J" for James. Small in tables.
export function Avatar({ name, size = 'md' }: { name?: string; size?: keyof typeof avatarSizes }) {
  const initial = name?.trim().charAt(0).toUpperCase() || '?';
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-accent-600 font-light text-accent-50 ${avatarSizes[size]}`}
    >
      {initial}
    </div>
  );
}

// Round icon in the same space as an initial, for records without a name to show (quotes, invoices)
export function IconAvatar({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
      <Icon className="h-6 w-6" />
    </div>
  );
}
