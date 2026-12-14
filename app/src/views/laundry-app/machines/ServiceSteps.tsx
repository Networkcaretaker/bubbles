import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, Hammer, House, SearchCheck, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Avatar } from '../../../components/ui/Badge';
import { Field, Input, Textarea } from '../../../components/ui/Form';
import { LoadingState } from '../../../components/ui/States';
import { servicingHooks } from '../../../hooks/machineHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { formatEuro } from '../../../functions/catalog_functions';
import { machineServiceKindLabel } from '../../../functions/machine_functions';
import { todayString } from '../../../functions/quote_functions';
import { formatDay } from '../../../functions/shared_functions';
import type { MachineInfo, MachineServiceKind } from '../../../types/machine_interface';

const STEPS = ['kind', 'who', 'work', 'extras', 'check'] as const;
type Step = (typeof STEPS)[number];
const STEP_NAMES: Record<Step, string> = { kind: 'Kind', who: 'Done by', work: 'What was done', extras: 'Cost and next service', check: 'Check' };

const KINDS: { value: MachineServiceKind; subtitle: string; icon: LucideIcon }[] = [
  { value: 'service', subtitle: 'Routine maintenance or cleaning', icon: Wrench },
  { value: 'repair', subtitle: 'Something was fixed or replaced', icon: Hammer },
  { value: 'inspection', subtitle: 'Checked over, nothing fixed', icon: SearchCheck },
];

// Record servicing on a machine (James, 2026-12-14), as steps: 1 service, repair or inspection → 2 in-house or a
// machine service vendor → 3 what was done and the day → 4 cost, reference and next service due (all optional) →
// 5 check and save. The same record as admin's Machines → Servicing; its note says which staff member recorded it.
export function ServiceSteps({ machine, recordedBy, onDone, onCancel }: {
  machine: MachineInfo;
  recordedBy: string; // The staff member's name
  onDone: () => void;
  onCancel: () => void;
}) {
  const { data: vendors, isLoading } = vendorHooks.useList();
  const create = servicingHooks.useCreate();
  const [step, setStep] = useState<Step>('kind');
  const [kind, setKind] = useState<MachineServiceKind>('service');
  const [vendorId, setVendorId] = useState<string | null>(null); // null = in-house
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayString());
  const [cost, setCost] = useState('');
  const [reference, setReference] = useState('');
  const [nextDue, setNextDue] = useState('');

  // As in the admin app: active vendors of type Machine service & repair
  const serviceVendors = (vendors ?? []).filter((vendor) => vendor.type === 'machine-service' && vendor.status !== 'inactive').sort((a, b) => a.name.localeCompare(b.name));
  const doneBy = vendorId ? (serviceVendors.find((vendor) => vendor.id === vendorId)?.name ?? 'Vendor') : 'In-house';
  const amount = cost.trim() === '' ? null : Math.round(Number(cost.replace(',', '.')) * 100) / 100;
  const costOk = amount === null || (Number.isFinite(amount) && amount >= 0);

  const position = STEPS.indexOf(step);
  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Record servicing"
      icon={Wrench}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${machine.name} · ${position + 1} of ${STEPS.length} · ${STEP_NAMES[step]}`}</p>}
      back={() => (position === 0 ? onCancel() : setStep(STEPS[position - 1]))}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  const save = async () => {
    try {
      await create.mutateAsync({
        machineId: machine.id,
        kind,
        vendorId,
        date,
        description: description.trim(),
        cost: amount,
        reference: reference.trim(),
        nextDue: nextDue || null,
        note: `Recorded by ${recordedBy}`,
      });
    } catch {
      return; // The error message is shown automatically; stay here
    }
    onDone();
  };

  if (step === 'kind') {
    return page(
      'What kind of work was it?',
      <TouchGrid>
        {KINDS.map((option) => (
          <TouchCard key={option.value} title={machineServiceKindLabel(option.value)} subtitle={option.subtitle} icon={option.icon} onClick={() => { setKind(option.value); setStep('who'); }} />
        ))}
      </TouchGrid>,
    );
  }

  if (step === 'who') {
    const choose = (id: string | null) => {
      setVendorId(id);
      setStep('work');
    };
    return page(
      'Who did it?',
      isLoading ? (
        <LoadingState />
      ) : (
        <TouchGrid>
          <TouchCard title="In-house" subtitle="One of us" icon={House} onClick={() => choose(null)} />
          {serviceVendors.map((vendor) => (
            <TouchCard key={vendor.id} title={vendor.name} avatar={<Avatar name={vendor.name} />} onClick={() => choose(vendor.id)} />
          ))}
        </TouchGrid>
      ),
    );
  }

  if (step === 'work') {
    return page(
      'What was done?',
      <>
        <Field label="What was done" required>
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Annual service, new door seal" className="text-base" />
        </Field>
        <Field label="Date" required>
          <Input type="date" value={date} max={todayString()} onChange={(e) => setDate(e.target.value)} className="py-3 text-base" />
        </Field>
        <TouchButton icon={ArrowRight} wide disabled={!description.trim() || !date || date > todayString()} onClick={() => setStep('extras')}>
          Next
        </TouchButton>
      </>,
    );
  }

  if (step === 'extras') {
    return page(
      'Anything else to record?',
      <>
        <p className="text-sm text-accent-300">All optional: leave them empty if you don’t know.</p>
        <Field label="Cost (without IVA)" error={costOk ? undefined : 'Enter an amount, e.g. 180 or 180.50'}>
          <Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="€" aria-invalid={!costOk} className="py-3 text-base" />
        </Field>
        <Field label="Invoice or reference">
          <Input value={reference} onChange={(e) => setReference(e.target.value)} className="py-3 text-base" />
        </Field>
        <Field label="Next service due">
          <Input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} className="py-3 text-base" />
        </Field>
        <TouchButton icon={ArrowRight} wide disabled={!costOk} onClick={() => setStep('check')}>
          Next
        </TouchButton>
      </>,
    );
  }

  return page(
    'Check and save',
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        <p className="text-lg font-medium text-white">{`${machineServiceKindLabel(kind)} · ${doneBy} · ${formatDay(date)}`}</p>
        <p className="text-base text-accent-50">{description.trim()}</p>
        {amount !== null && <p className="text-base text-accent-50">{`${formatEuro(amount)} without IVA`}</p>}
        {reference.trim() && <p className="text-base text-accent-50">{`Ref ${reference.trim()}`}</p>}
        {nextDue && <p className="text-base text-accent-50">{`Next service due ${formatDay(nextDue)}`}</p>}
        <p className="pt-1 text-sm text-accent-300">{`Recorded by ${recordedBy}`}</p>
      </div>
      <TouchButton icon={Check} wide disabled={create.isPending} onClick={save}>
        {create.isPending ? 'Saving…' : 'Save'}
      </TouchButton>
    </>,
  );
}
