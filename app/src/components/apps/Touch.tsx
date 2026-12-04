import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '../ui/PageHeader';

// Building blocks for the Laundry app and Client app (Feature Phase 9). They're mobile-first and touch-first
// (phones and tablets): big tap targets (at least 44px, cards 72px), no tables or hover-only controls, and 2
// columns from tablet size up, so a desktop browser looks like a tablet.

// A page in one of the apps: the usual header, then a centred column that scrolls. A step inside a section (the
// apps flow like wizards) passes back: the page a Back button at the top goes to.
export function AppPage({ title, icon, subtitle, actions, back, children }: {
  title: string;
  back?: string;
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
          {back && <BackButton to={back} />}
          {children}
        </div>
      </div>
    </div>
  );
}

// Big Back button for app steps (a 48px tap target)
export function BackButton({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-accent-500 bg-brand-900/60 px-5 text-lg font-medium text-accent-100 transition hover:border-accent-300 active:scale-[0.98]"
    >
      <ArrowLeft className="h-5 w-5" />
      Back
    </Link>
  );
}

// 1 column on a phone, 2 from a small tablet up (desktop too: James, 2026-12-03)
export function TouchGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;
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
}

// One big card that is a single tap target. No right chevron: in the apps chevrons are only for things that expand
// (James, 2026-12-04).
export function TouchCard({ title, subtitle, icon: Icon, avatar, badge, to, onClick, soon = false }: TouchCardProps) {
  const className = `flex min-h-[72px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
    soon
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
  if (soon) return <div className={className} aria-disabled="true">{content}</div>;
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

