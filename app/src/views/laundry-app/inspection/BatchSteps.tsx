import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowRight, Check, SearchCheck } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { BATCH_COLOUR_OPTIONS, BATCH_NAME_SUGGESTIONS } from '../../../functions/batch_functions';
import type { BatchColour } from '../../../types/batch_interface';

export interface BatchStepValues {
  name: string;
  colour: BatchColour | null;
  bagNumbers: number[];
}

// Adding or changing one batch in Inspection (Feature Phase 9, James 2026-12-04), as its own steps:
// 1 name (required, with suggestions) → 2 colour (optional; tapping one moves on) → 3 which bags it came from
// (optional; skipped when the order has no bag count). The last step's button calls onSubmit. Back on the first step
// calls onCancel. No net / tag number in the app (James: admin only for now).
export function BatchSteps({ number, bagsCount, initial, mode, busy = false, onSubmit, onCancel }: {
  number: string; // "B3"
  bagsCount: number;
  initial: BatchStepValues;
  mode: 'add' | 'change';
  busy?: boolean;
  onSubmit: (values: BatchStepValues) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<'name' | 'colour' | 'bags'>('name');
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const bags = Array.from({ length: bagsCount }, (_, index) => index + 1);
  const total = bags.length > 0 ? 3 : 2;
  const title = `${number}${values.name.trim() ? ` ${values.name.trim()}` : ''}`;
  const finishLabel = busy ? 'Saving…' : mode === 'add' ? 'Add batch' : 'Save changes';

  const finish = (latest: BatchStepValues) =>
    onSubmit({ name: latest.name.trim(), colour: latest.colour, bagNumbers: [...latest.bagNumbers].sort((a, b) => a - b) });

  const page = (children: ReactNode, back: () => void, position: number, what: string) => (
    <AppPage
      title="Inspection"
      icon={SearchCheck}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{mode === 'add' ? 'Add batch' : 'Change batch'} · {position} of {total} · {what}</p>}
      back={back}
    >
      {children}
    </AppPage>
  );

  if (step === 'name') {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (!values.name.trim()) {
        setNameError('Give the batch a name, e.g. Master Bedroom');
        return;
      }
      setStep('colour');
    };
    return page(
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-2xl font-bold text-white">{number}: what’s in it?</p>
        <Field label="Name" required error={nameError} hint="Tap a suggestion or type your own">
          <Input
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
            className="py-3 text-base"
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(nameError)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {BATCH_NAME_SUGGESTIONS.map((suggestion) => (
            <Chip key={suggestion} selected={values.name === suggestion} onClick={() => setValues({ ...values, name: suggestion })}>
              {suggestion}
            </Chip>
          ))}
        </div>
        <TouchButton type="submit" icon={ArrowRight} wide>
          Next
        </TouchButton>
      </form>,
      onCancel,
      1,
      'Name',
    );
  }

  if (step === 'colour') {
    const moveOn = (latest: BatchStepValues) => (bags.length > 0 ? setStep('bags') : finish(latest));
    return page(
      <>
        <p className="text-2xl font-bold text-white">{title}: colour?</p>
        <TouchGrid>
          {BATCH_COLOUR_OPTIONS.map((option) => (
            <TouchCard
              key={option.value}
              title={option.label}
              badge={values.colour === option.value ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
              onClick={() => {
                if (busy) return;
                const latest = { ...values, colour: option.value };
                setValues(latest);
                moveOn(latest);
              }}
            />
          ))}
        </TouchGrid>
        <TouchButton icon={ArrowRight} variant="secondary" wide disabled={busy} onClick={() => moveOn(values)}>
          {bags.length === 0 ? (values.colour ? finishLabel : `Skip · ${finishLabel}`) : values.colour ? 'Next' : 'Skip'}
        </TouchButton>
      </>,
      () => setStep('name'),
      2,
      'Colour',
    );
  }

  return page(
    <>
      <p className="text-2xl font-bold text-white">{title}: which bags did it come from?</p>
      <p className="text-sm text-accent-300">Tap each bag. Optional.</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {bags.map((bag) => (
          <TouchButton
            key={bag}
            variant={values.bagNumbers.includes(bag) ? 'primary' : 'secondary'}
            onClick={() =>
              setValues({ ...values, bagNumbers: values.bagNumbers.includes(bag) ? values.bagNumbers.filter((entry) => entry !== bag) : [...values.bagNumbers, bag] })
            }
          >
            Bag {bag}/{bagsCount}
          </TouchButton>
        ))}
      </div>
      <TouchButton icon={Check} wide disabled={busy} onClick={() => finish(values)}>
        {finishLabel}
      </TouchButton>
    </>,
    () => setStep('colour'),
    3,
    'Bags',
  );
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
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
