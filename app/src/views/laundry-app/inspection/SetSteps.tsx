import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, SearchCheck } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { ITEM_CATEGORY_OPTIONS } from '../../../functions/catalog_functions';
import { itemLineName } from '../../../functions/batch_functions';
import { formatSetLines, setPieceCount, setToBatchLines } from '../../../functions/item_set_functions';
import { plural } from '../../../functions/shared_functions';
import type { CatalogItem, ItemCategory } from '../../../types/item_interface';
import type { ItemSet } from '../../../types/item_set_interface';
import type { ItemStepValues } from './ItemSteps';

type Step = 'category' | 'set' | 'quantity' | 'check';

// Adding all of an item set's items in Inspection (James, 2026-12-05): category → set → how many sets → check.
// Each set item becomes a line with its size, amount × how many sets and the item's usual services (change them
// on a line afterwards), grouped under the set's name like on the batch page. Back on the first step calls onCancel.
export function SetSteps({ batchName, sets, items, busy = false, onSubmit, onCancel }: {
  batchName: string; // "B2 Linen"
  sets: ItemSet[];
  items: CatalogItem[];
  busy?: boolean;
  onSubmit: (lines: ItemStepValues[], set: ItemSet, count: number) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState<ItemCategory | null>(null);
  const [setId, setSetId] = useState('');
  const [count, setCount] = useState(1);

  const itemById = new Map(items.map((item) => [item.id, item]));
  // Active sets that have items
  const usable = sets.filter((entry) => entry.status === 'active' && entry.lines.length > 0);
  const categories = ITEM_CATEGORY_OPTIONS.filter((option) => usable.some((entry) => entry.category === option.value));
  const choosable = usable.filter((entry) => entry.category === category).sort((a, b) => a.name.localeCompare(b.name));
  const chosen = usable.find((entry) => entry.id === setId);

  const steps: Step[] = ['category', 'set', 'quantity', 'check'];
  const position = steps.indexOf(step) + 1;
  const back = () => (position <= 1 ? onCancel() : setStep(steps[position - 2]));

  const selectedMark = <Check className="h-6 w-6 shrink-0 text-accent-300" />;
  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Inspection"
      icon={SearchCheck}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Add a set · {position} of {steps.length} · {batchName}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'category') {
    return page(
      'What kind of set?',
      categories.length ? (
        <TouchGrid>
          {categories.map((option) => (
            <TouchCard
              key={option.value}
              title={option.label}
              badge={category === option.value ? selectedMark : undefined}
              onClick={() => {
                setCategory(option.value);
                setStep('set');
              }}
            />
          ))}
        </TouchGrid>
      ) : (
        <p className="text-accent-300">No item sets yet. Add them in Setup → Item Sets.</p>
      ),
    );
  }

  if (step === 'set') {
    return page(
      'Which set?',
      <TouchGrid>
        {choosable.map((entry) => (
          <TouchCard
            key={entry.id}
            title={entry.name}
            subtitle={`${plural(setPieceCount(entry), 'piece')} · ${formatSetLines(entry, itemById)}`}
            badge={setId === entry.id ? selectedMark : undefined}
            onClick={() => {
              setSetId(entry.id);
              setStep('quantity');
            }}
          />
        ))}
      </TouchGrid>,
    );
  }

  if (!chosen) return null;

  if (step === 'quantity') {
    return page(
      `${chosen.name}: how many sets?`,
      <>
        <TouchCounter label="Sets" value={count} onChange={setCount} />
        <TouchButton icon={ArrowRight} wide disabled={count < 1} onClick={() => setStep('check')}>
          Next
        </TouchButton>
      </>,
    );
  }

  const { lines, missing } = setToBatchLines(chosen, itemById, chosen.name, count);
  return page(
    `${count > 1 ? `${count} × ` : ''}${chosen.name}`,
    <>
      <p className="text-sm text-accent-300">These items are added, each with its usual services. Change any of them afterwards.</p>
      <div className="space-y-3">
        {lines.map((line, index) => (
          <div key={index} className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-600 text-lg font-bold text-white">{line.quantity}</div>
            <p className="min-w-0 flex-1 truncate text-lg font-medium text-white">{itemLineName(line, itemById)}</p>
          </div>
        ))}
      </div>
      {missing > 0 && <p className="text-sm text-warning-300">{plural(missing, 'item')} in the set no longer exist and are left out.</p>}
      <TouchButton icon={Check} wide disabled={busy || lines.length === 0} onClick={() => onSubmit(lines, chosen, count)}>
        {busy ? 'Saving…' : `Add ${plural(lines.reduce((total, line) => total + line.quantity, 0), 'item')}`}
      </TouchButton>
    </>,
  );
}
