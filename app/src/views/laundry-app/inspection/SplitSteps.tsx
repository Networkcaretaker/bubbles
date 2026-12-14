import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, Droplets, MoreHorizontal, RotateCcw, Scissors, Truck, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { itemHooks } from '../../../hooks/catalogHooks';
import { itemLineLabel, subBatchReasonLabel } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import type { Batch, SubBatchReason } from '../../../types/batch_interface';
import type { LineMove } from '../../../functions/batch_functions';

export interface SplitValues {
  reason: SubBatchReason;
  name: string;
  moves: LineMove[];
}

const REASONS: { value: SubBatchReason; subtitle: string; icon: LucideIcon }[] = [
  { value: 'stain-treatment', subtitle: 'Stained items: they go to Treatment', icon: Droplets },
  { value: 'rewash', subtitle: 'Wash again: they go back to Counted', icon: RotateCcw },
  { value: 'outsourcing', subtitle: 'Sent out to a vendor', icon: Truck },
  { value: 'hang-drying', subtitle: 'Can’t go in the dryer', icon: Wind },
  { value: 'other', subtitle: 'Kept apart for another reason', icon: MoreHorizontal },
];

// Splitting items off a counted batch into a sub-batch in Inspection (Feature Phase 9, James 2026-12-04), as steps:
// 1 why (Stain treatment first: that's how items are sent for treatment) → 2 how many of each item → 3 check, with
// the sub-batch's name (the reason unless changed). The last step's button calls onSubmit; Back on the first step
// calls onCancel. Saved with the admin's split code (one transaction: the items move, the sub-batch is B1.1, B1.2…;
// a stain treatment sub-batch starts at Treatment, others keep the batch's status).
export function SplitSteps({ batch, nextCode, busy = false, onSubmit, onCancel }: {
  batch: Batch;
  nextCode: string; // "B1.2"
  busy?: boolean;
  onSubmit: (values: SplitValues) => void;
  onCancel: () => void;
}) {
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const lines = batch.itemLines ?? [];

  const [step, setStep] = useState<'reason' | 'items' | 'check'>('reason');
  const [reason, setReason] = useState<SubBatchReason | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [name, setName] = useState('');

  const moves: LineMove[] = lines.filter((line) => (counts[line.id] ?? 0) > 0).map((line) => ({ lineId: line.id, quantity: counts[line.id] }));
  const moving = moves.reduce((total, move) => total + move.quantity, 0);
  const subName = name.trim() || subBatchReasonLabel(reason);

  const page = (heading: string, children: ReactNode, back: () => void, position: number, what: string) => (
    <AppPage
      title="Inspection"
      icon={Scissors}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Split items off · {position} of 3 · {what}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'reason') {
    return page(
      `Why split items off ${batch.name}?`,
      <TouchGrid>
        {REASONS.map((option) => (
          <TouchCard
            key={option.value}
            title={subBatchReasonLabel(option.value)}
            subtitle={option.subtitle}
            icon={option.icon}
            badge={reason === option.value ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
            onClick={() => {
              setReason(option.value);
              setStep('items');
            }}
          />
        ))}
      </TouchGrid>,
      onCancel,
      1,
      'Why',
    );
  }

  if (step === 'items') {
    return page(
      `${subBatchReasonLabel(reason)}: which items?`,
      <>
        <p className="text-sm text-accent-300">How many of each go into the new sub-batch. The rest stay in {batch.name}.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lines.map((line) => (
            <TouchCounter
              key={line.id}
              label={itemLineLabel(line, itemById)}
              hint={`of ${line.quantity}`}
              max={line.quantity}
              value={counts[line.id] ?? 0}
              onChange={(value) => setCounts({ ...counts, [line.id]: value })}
            />
          ))}
        </div>
        <TouchButton icon={ArrowRight} wide disabled={moving === 0} onClick={() => setStep('check')}>
          Next{moving ? `: ${plural(moving, 'item')}` : ''}
        </TouchButton>
      </>,
      () => setStep('reason'),
      2,
      'Items',
    );
  }

  return page(
    `Check: ${nextCode} ${subName}`,
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {moves.map((move) => {
          const line = lines.find((entry) => entry.id === move.lineId);
          return (
            <p key={move.lineId} className="text-base text-accent-50">
              {move.quantity} × {line ? itemLineLabel(line, itemById) : 'Item'}
            </p>
          );
        })}
        <p className="pt-1 text-sm text-accent-300">
          {plural(moving, 'item')} move from {batch.name} to {nextCode}
          {reason === 'stain-treatment' ? ', which goes to Treatment.' : reason === 'rewash' ? ', which goes back to Counted, ready to wash again.' : reason === 'outsourcing' ? ', which waits to go to a vendor.' : '.'}
        </p>
      </div>
      <Field label="Sub-batch name" hint={`Optional: “${subBatchReasonLabel(reason)}” if left empty`}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={subBatchReasonLabel(reason)} autoComplete="off" className="py-3 text-base" />
      </Field>
      <TouchButton icon={Scissors} wide disabled={busy || moving === 0 || !reason} onClick={() => reason && onSubmit({ reason, name: subName, moves })}>
        {busy ? 'Splitting…' : `Split off ${plural(moving, 'item')}`}
      </TouchButton>
    </>,
    () => setStep('items'),
    3,
    'Check',
  );
}
