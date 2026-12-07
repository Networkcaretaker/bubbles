import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '../ui/PageHeader';

// Building blocks for the Laundry app and Client app (Feature Phase 9). They're mobile-first and touch-first
// (phones and tablets): big tap targets (at least 44px, cards 72px), no tables or hover-only controls, and 2
// columns from tablet size up, so a desktop browser looks like a tablet.

// A page in one of the apps: the usual header, then a centred column that scrolls. A step inside a section (the
// apps flow like wizards) passes back: where the Back button at the top goes (a page, or a function for a step
// inside the same page). buttons sit next to Back, on the right, e.g. "New Order".
export function AppPage({ title, icon, subtitle, actions, back, buttons, children }: {
  title: string;
  back?: string | (() => void);
  buttons?: ReactNode;
  icon?: LucideIcon;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col">
      <PageHeader title={title} icon={icon} subtitle={subtitle} actions={actions} />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-6xl space-y-4">
          {(back || buttons) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {back ? <BackButton back={back} /> : <span />}
              {buttons && <div className="flex flex-wrap items-center gap-3">{buttons}</div>}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

// Big Back button for app steps (a 48px tap target): to a page, or a step back inside the page
export function BackButton({ back }: { back: string | (() => void) }) {
  return typeof back === 'string' ? (
    <TouchButton to={back} icon={ArrowLeft} variant="secondary">Back</TouchButton>
  ) : (
    <TouchButton onClick={back} icon={ArrowLeft} variant="secondary">Back</TouchButton>
  );
}

const TOUCH_BUTTON_CLASSES = {
  primary: 'border-accent-300 bg-accent-600 text-white hover:bg-accent-500',
  secondary: 'border-accent-500 bg-brand-900/60 text-accent-100 hover:border-accent-300',
};

// A big app button (48px high). primary = the step's main action ("Confirm Booking"); wide stretches it across.
// soon = not built yet: greyed with "Soon", can't be tapped.
export function TouchButton({ children, icon: Icon, to, onClick, variant = 'primary', disabled = false, wide = false, soon = false, type = 'button' }: {
  children: ReactNode;
  icon?: LucideIcon;
  to?: string;
  onClick?: () => void;
  variant?: keyof typeof TOUCH_BUTTON_CLASSES;
  disabled?: boolean;
  wide?: boolean;
  soon?: boolean;
  type?: 'button' | 'submit';
}) {
  const className = `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-5 text-lg font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${
    wide ? 'w-full' : ''
  } ${soon ? 'cursor-default border-accent-500/30 bg-brand-900/40 text-accent-100 opacity-60 active:scale-100' : TOUCH_BUTTON_CLASSES[variant]}`;
  const content = (
    <>
      {Icon && <Icon className="h-5 w-5" />}
      {children}
      {soon && <SoonTag />}
    </>
  );
  if (soon) return <span className={className} aria-disabled="true">{content}</span>;
  if (to && !disabled) return <Link to={to} className={className}>{content}</Link>;
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={className}>
      {content}
    </button>
  );
}

// A number with big − and + buttons either side; the number can also be typed. Never below 0 or above max.
// hint shows under the label, e.g. "of 4".
export function TouchCounter({ label, value, onChange, max = 9999, hint }: { label: string; value: number; onChange: (value: number) => void; max?: number; hint?: string }) {
  const set = (next: number) => onChange(Math.max(0, Math.min(max, Math.round(next) || 0)));
  const button = 'flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-accent-500 bg-brand-900/60 text-accent-100 transition hover:border-accent-300 active:scale-95 disabled:opacity-40';
  return (
    <div className="rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
      <p className={`text-lg font-medium text-white ${hint ? '' : 'mb-3'}`}>{label}</p>
      {hint && <p className="mb-3 text-sm text-accent-300">{hint}</p>}
      <div className="flex items-center gap-3">
        <button type="button" className={button} onClick={() => set(value - 1)} disabled={value <= 0} aria-label={`One less: ${label}`}>
          <Minus className="h-6 w-6" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={value || ''}
          placeholder="0"
          onChange={(e) => set(Number(e.target.value))}
          onFocus={(e) => e.target.select()}
          aria-label={label}
          // remove-arrow: no browser up/down arrows beside the number (James, 2026-12-07): − and + do that
          className="remove-arrow h-14 min-w-0 flex-1 rounded-2xl border border-accent-500 bg-brand-900/60 text-center text-3xl font-bold text-white placeholder:text-accent-500 focus:border-accent-300 focus:outline-none"
        />
        <button type="button" className={button} onClick={() => set(value + 1)} disabled={value >= max} aria-label={`One more: ${label}`}>
          <Plus className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}

// 1 column on a phone, 2 from a small tablet up (desktop too: James, 2026-12-03)
export function TouchGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;
}

// Small tiles (e.g. work orders to choose from): 2 across on every screen (James, 2026-12-03)
export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

interface TouchCardProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  avatar?: ReactNode; // Instead of an icon, e.g. <Avatar name=… />
  badge?: ReactNode;
  to?: string; // Opens a page…
  onClick?: () => void; // …or does something
  soon?: boolean; // Not built yet: greyed, can't be tapped, "Soon"
  disabled?: boolean; // Can't be used here (e.g. nothing to clone): greyed, can't be tapped; say why in the subtitle
}

// One big card that is a single tap target. No right chevron: in the apps chevrons are only for things that expand
// (James, 2026-12-04).
export function TouchCard({ title, subtitle, icon: Icon, avatar, badge, to, onClick, soon = false, disabled = false }: TouchCardProps) {
  const off = soon || disabled;
  const className = `flex min-h-[72px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
    off
      ? 'cursor-default border-accent-500/30 bg-brand-900/40 opacity-60'
      : 'border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 hover:border-accent-300 active:scale-[0.98]'
  }`;
  const content = (
    <>
      {avatar ??
        (Icon && (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
            <Icon className="h-6 w-6" />
          </div>
        ))}
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-medium text-white">{title}</p>
        {subtitle && <p className="truncate text-sm text-accent-300">{subtitle}</p>}
      </div>
      {soon ? <SoonTag /> : badge}
    </>
  );
  if (off) return <div className={className} aria-disabled="true">{content}</div>;
  if (to) return <Link to={to} className={className}>{content}</Link>;
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

export function SoonTag() {
  return <span className="shrink-0 rounded bg-muted-500/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-300">Soon</span>;
}

