import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { TouchButton, TouchCounter } from '../../../components/apps/Touch';
import { AlertTriangle, Check, Clock, Layers } from 'lucide-react';
import { itemHooks } from '../../../hooks/catalogHooks';
import { compareExpected, itemLineName, totalsByItem } from '../../../functions/batch_functions';
import type { Batch } from '../../../types/batch_interface';
import { Badge } from '../../../components/ui/Badge';
import { daysUntilDue, dueState } from '../../../functions/work_order_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import { DueBadge } from '../../work-orders/DueBadge';

// Shared by the Inspection pages (Feature Phase 9)

// One batch in a list: "B2 Towels", "Whites · Bag 1 of 3", and buttons on the right (change, remove…). to makes the
// whole card open a page (e.g. the batch's items).
export function BatchCard({ label, detail, actions, badge, to }: { label: string; detail?: string; actions?: ReactNode; badge?: ReactNode; to?: string }) {
  const className = 'flex min-h-[72px] items-center gap-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4';
  const content = (
    <>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
        <Layers className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-medium text-white">{label}</p>
        {detail && <p className="truncate text-sm text-accent-300">{detail}</p>}
      </div>
      {badge}
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </>
  );
  if (to) return <Link to={to} className={`${className} transition hover:border-accent-300 active:scale-[0.98]`}>{content}</Link>;
  return <div className={className}>{content}</div>;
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

// What the order expects (a clone or a quote) against what's been counted in all its batches (each item is only ever
// in one place), on Inspection's order page. Nothing when nothing is expected.
export function ExpectedCounted({ order, batches }: { order: Pick<WorkOrder, 'expectedItems'>; batches: Pick<Batch, 'itemLines'>[] }) {
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const expected = order.expectedItems ?? [];
  if (!expected.length) return null;
  const rows = compareExpected(expected, totalsByItem(batches.flatMap((batch) => batch.itemLines ?? [])));
  return (
    <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
      <p className="text-sm font-medium text-accent-400">Expected · counted in all the order’s batches</p>
      {rows.map((row) => (
        <div key={`${row.itemId}|${row.size ?? ''}`} className="flex items-center justify-between gap-3 text-base">
          <span className="min-w-0 truncate text-accent-50">{itemLineName(row, itemById)}</span>
          <span className={`flex shrink-0 items-center gap-1 ${row.difference === 0 ? 'text-success-300' : 'text-warning-300'}`}>
            {row.difference !== 0 && <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
            {row.counted} of {row.expected}
          </span>
        </div>
      ))}
    </div>
  );
}

// Change one item line's quantity in a popup (James, 2026-12-07): tap the number on its card, instead of going
// through every step of Change. Save is off at 0 (Remove takes an item off) and while saving.
export function QuantityDialog({ title, initial, busy, onSave, onClose }: { title: string; initial: number; busy: boolean; onSave: (quantity: number) => void; onClose: () => void }) {
  const [quantity, setQuantity] = useState(initial);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (quantity >= 1 && quantity !== initial) onSave(quantity);
          else if (quantity === initial) onClose();
        }}
        className="w-full max-w-md space-y-4 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900 to-brand-700 p-4"
      >
        <p className="text-xl font-medium text-white">{title}</p>
        <TouchCounter label="Quantity" value={quantity} onChange={setQuantity} />
        <div className="grid grid-cols-2 gap-3">
          <TouchButton variant="secondary" onClick={onClose}>
            Cancel
          </TouchButton>
          <TouchButton type="submit" icon={Check} disabled={busy || quantity < 1}>
            {busy ? 'Saving…' : 'Save'}
          </TouchButton>
        </div>
      </form>
    </div>
  );
}

// A tappable suggestion, e.g. a batch name or an item's group
export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-base transition active:scale-95 ${
        selected ? 'border-accent-300 bg-accent-600 text-white' : 'border-accent-500 bg-brand-900/60 text-accent-100 hover:border-accent-300'
      }`}
    >
      {children}
    </button>
  );
}
