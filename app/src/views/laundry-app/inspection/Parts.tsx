import type { ReactNode } from 'react';
import { Check, Clock, Layers } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';
import { daysUntilDue, dueState } from '../../../functions/work_order_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import { DueBadge } from '../../work-orders/DueBadge';

// Shared by the Inspection pages (Feature Phase 9)

// One batch in a list: "B2 Towels", "Whites · Bag 1 of 3", and buttons on the right (change, remove…)
export function BatchCard({ label, detail, actions, badge }: { label: string; detail?: string; actions?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
        <Layers className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-medium text-white">{label}</p>
        {detail && <p className="truncate text-sm text-accent-300">{detail}</p>}
      </div>
      {badge}
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

// A 48px square icon button, e.g. change or remove a batch
export function SquareButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-500 bg-brand-900/60 text-accent-100 transition hover:border-accent-300 active:scale-95"
    >
      {children}
    </button>
  );
}

// "B2 Towels added": then Add another batch or Continue (the caller's buttons)
export function BatchAdded({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return (
    <>
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success-500/20 text-success-300">
          <Check className="h-8 w-8" />
        </div>
        <p className="text-2xl font-bold text-white">{title}</p>
        {detail && <p className="text-accent-300">{detail}</p>}
      </div>
      {children}
    </>
  );
}

// When it's due, on the Inspection order tiles (James, 2026-12-04): Overdue, Due today and Due tomorrow as everywhere
// else, otherwise a countdown ("Due in 3 days")
export function DueCountdown({ order }: { order: Pick<WorkOrder, 'status' | 'dueDate'> }) {
  const state = dueState(order);
  if (state !== 'later') return <DueBadge state={state} />;
  return (
    <Badge tone="muted">
      <span className="flex items-center gap-1">
        <Clock className="h-3 w-3" aria-hidden="true" /> Due in {daysUntilDue(order.dueDate)} days
      </span>
    </Badge>
  );
}
