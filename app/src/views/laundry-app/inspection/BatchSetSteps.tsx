import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, Layers2, SearchCheck } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { batchColourLabel } from '../../../functions/batch_functions';
import { formatSetLines } from '../../../functions/item_set_functions';
import { batchSetNames, batchSetPieceCount, batchesText } from '../../../functions/batch_set_functions';
import { plural } from '../../../functions/shared_functions';
import type { CatalogItem } from '../../../types/item_interface';
import type { BatchSet } from '../../../types/batch_set_interface';
import type { BatchToAdd } from '../../../hooks/useAddBatches';
import { BatchCard } from './Parts';

// Adding a batch set in Inspection (James, 2026-12-12): choose the set (one at a time) → which bags each of its
// batches came from, one page per batch (any number of bags, e.g. a master cabin in two; optional; skipped when the
// order has no bag count) → check → add them all. When the set has as many batches as the order has bags, batch 1
// starts on bag 1, batch 2 on bag 2… to change where they differ. Back on the first step calls onCancel.
export function BatchSetSteps({ firstNumber, bagsCount, sets, items, busy = false, finishLabel, onSubmit, onCancel }: {
  firstNumber: number; // The first batch's number, e.g. 3 for B3
  bagsCount: number;
  sets: BatchSet[];
  items: CatalogItem[];
  busy?: boolean;
  finishLabel: (count: number) => string; // "Add 5 batches"
  onSubmit: (batches: BatchToAdd[], set: BatchSet) => void;
  onCancel: () => void;
}) {
  const [setId, setSetId] = useState('');
  const [step, setStep] = useState<'set' | number | 'check'>('set'); // A number: that batch's bags
  const [bags, setBags] = useState<number[][]>([]);

  const itemById = new Map(items.map((item) => [item.id, item]));
  const usable = sets.filter((entry) => entry.status === 'active' && entry.batches.length > 0).sort((a, b) => a.name.localeCompare(b.name));
  const chosen = usable.find((entry) => entry.id === setId);
  const bagList = Array.from({ length: bagsCount }, (_, index) => index + 1);
  const count = chosen?.batches.length ?? 0;
  const total = 2 + (bagsCount > 0 ? count : 0); // Set, each batch's bags, check
  const position = step === 'set' ? 1 : step === 'check' ? total : step + 2;
  const label = (index: number) => `B${firstNumber + index} ${chosen?.batches[index]?.name ?? ''}`;

  const choose = (set: BatchSet) => {
    setSetId(set.id);
    // One bag per batch when they match, in order; otherwise none chosen yet
    setBags(set.batches.map((_, index) => (set.batches.length === bagsCount ? [index + 1] : [])));
    setStep(bagsCount > 0 ? 0 : 'check');
  };
  const back = () => {
    if (step === 'set') onCancel();
    else if (step === 'check') setStep(bagsCount > 0 && count > 0 ? count - 1 : 'set');
    else setStep(step === 0 ? 'set' : step - 1);
  };

  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Inspection"
      icon={SearchCheck}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`Add a batch set · ${position} of ${chosen ? total : '…'}${chosen ? ` · ${chosen.name}` : ''}`}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'set' || !chosen) {
    return page(
      'Which batch set?',
      usable.length ? (
        <TouchGrid>
          {usable.map((entry) => (
            <TouchCard
              key={entry.id}
              title={entry.name}
              subtitle={`${batchesText(entry.batches.length)} · ${plural(batchSetPieceCount(entry), 'piece')} · ${batchSetNames(entry)}`}
              icon={Layers2}
              badge={entry.id === setId ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
              onClick={() => choose(entry)}
            />
          ))}
        </TouchGrid>
      ) : (
        <p className="text-accent-300">No batch sets yet. Add them in Setup → Batch Sets.</p>
      ),
    );
  }

  const batches: BatchToAdd[] = chosen.batches.map((batch, index) => ({
    name: batch.name,
    colour: batch.colour,
    bagNumbers: [...(bags[index] ?? [])].sort((a, b) => a - b),
    lines: batch.lines,
  }));

  if (step === 'check') {
    return page(
      `Add ${chosen.name}?`,
      <>
        <div className="space-y-3">
          {batches.map((batch, index) => (
            <BatchCard
              key={index}
              label={label(index)}
              detail={[
                batch.colour ? batchColourLabel(batch.colour) : '',
                bagsCount > 0 ? (batch.bagNumbers.length ? `${batch.bagNumbers.length === 1 ? 'Bag' : 'Bags'} ${batch.bagNumbers.join(', ')} of ${bagsCount}` : 'No bag') : '',
                batch.lines?.length ? formatSetLines({ lines: batch.lines }, itemById) : 'No items',
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          ))}
        </div>
        <p className="text-sm text-accent-300">Each batch starts at Sorting with its items counted. Change any count on the batch afterwards.</p>
        <TouchButton icon={Check} wide disabled={busy} onClick={() => onSubmit(batches, chosen)}>
          {busy ? 'Adding…' : finishLabel(batches.length)}
        </TouchButton>
      </>,
    );
  }

  // Which bags this batch came from; bags already given to another batch in the set say so
  const index = step;
  const mine = bags[index] ?? [];
  const usedBy = (bag: number) => bags.findIndex((entry, other) => other !== index && entry.includes(bag));
  const toggle = (bag: number) => setBags(bags.map((entry, other) => (other !== index ? entry : entry.includes(bag) ? entry.filter((value) => value !== bag) : [...entry, bag])));
  return page(
    `${label(index)}: which bags?`,
    <>
      <p className="text-sm text-accent-300">Tap each bag it came from. Optional.</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {bagList.map((bag) => {
          const other = usedBy(bag);
          return (
            <TouchButton key={bag} variant={mine.includes(bag) ? 'primary' : 'secondary'} onClick={() => toggle(bag)}>
              <span className="flex flex-col items-center leading-tight">
                <span>{`Bag ${bag}/${bagsCount}`}</span>
                {other >= 0 && <span className="text-xs font-normal opacity-75">{`in B${firstNumber + other}`}</span>}
              </span>
            </TouchButton>
          );
        })}
      </div>
      <TouchButton icon={ArrowRight} wide onClick={() => setStep(index + 1 < count ? index + 1 : 'check')}>
        {index + 1 < count ? `Next: ${label(index + 1)}` : 'Next: check'}
      </TouchButton>
    </>,
  );
}
