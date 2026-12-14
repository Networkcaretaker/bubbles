import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, Clock, Package, PackageCheck, PackageX, Shirt } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { itemHooks } from '../../../hooks/catalogHooks';
import { batchLabel, itemCount, itemLineLabel, needsIroning } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import { toDayString } from '../../../functions/work_order_functions';
import type { CheckIn } from '../../../services/outsourcing_service';
import type { Batch } from '../../../types/batch_interface';
import type { Outsourcing } from '../../../types/outsourcing_interface';
import type { Service } from '../../../types/service_interface';

type Step = 'count' | 'rest' | 'next' | 'check';
const STEP_NAMES: Record<Step, string> = { count: 'Count', rest: 'Missing items', next: 'What’s next', check: 'Check' };

// Back from vendor, as steps (James, 2026-12-14; the admin app's CheckInForm does the same): 1 how many of each item came
// back, all filled in → 2 only when some are missing: still at the vendor, or not coming back → 3 ready to pack or our
// ironing (not while some are still at the vendor: the batch waits) → 4 check and save. Today is the day it came back.
export function CheckInSteps({ batch, record, services, busy, onSubmit, onCancel }: {
  batch: Batch;
  record: Outsourcing;
  services: Service[];
  busy: boolean;
  onSubmit: (values: Omit<CheckIn, 'returnedBy'>) => void;
  onCancel: () => void;
}) {
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const lines = batch.itemLines ?? [];
  const [step, setStep] = useState<Step>('count');
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(lines.map((line) => [line.id, line.quantity])));
  const [lost, setLost] = useState(false); // The missing ones aren't coming back
  const [ironing, setIroning] = useState(false);

  const back = lines.reduce((sum, line) => sum + (counts[line.id] ?? 0), 0);
  const missing = itemCount(lines) - back;
  const waiting = missing > 0 && !lost;
  const suggestIroning = needsIroning(batch, new Map(services.map((service) => [service.id, service])));
  const partly = record.returnedCount !== null;

  const steps: Step[] = ['count', ...(missing ? (['rest'] as Step[]) : []), ...(waiting ? [] : (['next'] as Step[])), 'check'];
  const position = steps.indexOf(step);
  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Back from vendor"
      icon={PackageCheck}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${batchLabel(batch)} · ${position + 1} of ${steps.length} · ${STEP_NAMES[step]}`}</p>}
      back={() => (position <= 0 ? onCancel() : setStep(steps[position - 1]))}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'count') {
    return page(
      `How many came back${partly ? ', in all' : ''}?`,
      <>
        <p className="text-sm text-accent-300">{partly ? 'Count the ones that came back before too.' : 'They’re all filled in: change any that didn’t come back.'}</p>
        <TouchGrid>
          {lines.map((line) => (
            <TouchCounter
              key={line.id}
              label={itemLineLabel(line, itemById)}
              hint={`${line.quantity} went out`}
              max={line.quantity}
              value={counts[line.id] ?? 0}
              onChange={(value) => setCounts({ ...counts, [line.id]: value })}
            />
          ))}
        </TouchGrid>
        <TouchButton icon={ArrowRight} wide disabled={back === 0} onClick={() => setStep(missing ? 'rest' : 'next')}>
          {missing ? `Next: ${back} back, ${missing} missing` : `Next: all ${back} back`}
        </TouchButton>
      </>,
    );
  }

  if (step === 'rest') {
    return page(
      `${plural(missing, 'item')} missing`,
      <TouchGrid>
        <TouchCard title="Still at the vendor" subtitle="The batch waits until they’re back" icon={Clock} onClick={() => { setLost(false); setStep('check'); }} />
        <TouchCard title="Not coming back" subtitle="Taken off the batch, not charged" icon={PackageX} onClick={() => { setLost(true); setStep('next'); }} />
      </TouchGrid>,
    );
  }

  if (step === 'next') {
    const choose = (iron: boolean) => {
      setIroning(iron);
      setStep('check');
    };
    return page(
      'What do they need now?',
      <TouchGrid>
        <TouchCard title="Ready to pack" subtitle={`Nothing else to do${suggestIroning ? '' : ' · suggested'}`} icon={Package} onClick={() => choose(false)} />
        <TouchCard title="Our ironing" subtitle={`Goes to Ironing${suggestIroning ? ' · suggested' : ''}`} icon={Shirt} onClick={() => choose(true)} />
      </TouchGrid>,
    );
  }

  return page(
    'Check and save',
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {lines.map((line) => (
          <p key={line.id} className="flex items-center justify-between gap-3 text-lg text-white">
            <span className="min-w-0 truncate">{itemLineLabel(line, itemById)}</span>
            <span className={`shrink-0 font-bold ${(counts[line.id] ?? 0) < line.quantity ? 'text-warning-300' : ''}`}>
              {counts[line.id] ?? 0} of {line.quantity}
            </span>
          </p>
        ))}
        <p className="pt-1 text-sm text-accent-300">
          {waiting
            ? `${plural(missing, 'item')} still at the vendor: the batch stays At vendor until everything is back.`
            : `${lost && missing ? `${plural(missing, 'item')} not coming back. ` : ''}The batch goes to ${ironing ? 'Ready to iron' : 'Dried, ready to pack'}.`}
        </p>
      </div>
      <TouchButton icon={Check} wide disabled={busy} onClick={() => onSubmit({ returned: counts, closeMissing: lost && missing > 0, ironing, returnedDate: toDayString(new Date()) })}>
        {busy ? 'Saving…' : waiting ? 'Save what came back' : 'Check in'}
      </TouchButton>
    </>,
  );
}
