import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, CalendarDays, Check, Handshake, PackageCheck, Send, SkipForward, Truck, Zap } from 'lucide-react';
import { LabelPrintPicker } from '../../../components/labels/LabelPrintPicker';
import { labelHooks } from '../../../hooks/labelHooks';
import { labelNames, vendorLabels } from '../../../functions/package_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import type { ClientJob } from '../../../types/client_job_interface';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Field, Input } from '../../../components/ui/Form';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { itemCount } from '../../../functions/batch_functions';
import { expectedBackFor, outsourcedServiceIds, suggestedVendorId, turnaroundFor, vendorServiceIds } from '../../../functions/outsourcing_functions';
import { plural, toggleIn } from '../../../functions/shared_functions';
import { comingBackLabel, goingOutLabel } from '../../../functions/vendor_functions';
import { formatDueDate, toDayString } from '../../../functions/work_order_functions';
import type { Batch } from '../../../types/batch_interface';
import type { VendorComingBack, VendorGoingOut } from '../../../types/vendor_interface';

export interface SendValues {
  vendorId: string;
  serviceIds: string[];
  goingOut: VendorGoingOut;
  comingBack: VendorComingBack;
  goingOutDate: string;
  expectedBackDate: string | null;
  vendorReference: string;
  now: boolean; // Goes out straight away: sent as it's saved
}

type Step = 'vendor' | 'services' | 'going' | 'when' | 'coming' | 'labels' | 'check';
const STEPS: Step[] = ['vendor', 'services', 'going', 'when', 'coming', 'labels', 'check'];
const STEP_NAMES: Record<Step, string> = { vendor: 'Vendor', services: 'Services', going: 'Going out', when: 'When', coming: 'Coming back', labels: 'Labels', check: 'Check' };

const GOING: { value: VendorGoingOut; subtitle: string; icon: LucideIcon }[] = [
  { value: 'vendor-collects', subtitle: 'They pick it up from us', icon: Handshake },
  { value: 'we-deliver', subtitle: 'We take it to them', icon: Truck },
];
const COMING: { value: VendorComingBack; subtitle: string; icon: LucideIcon }[] = [
  { value: 'vendor-delivers', subtitle: 'They bring it back', icon: Handshake },
  { value: 'we-collect', subtitle: 'We pick it up from them', icon: Truck },
];

const tick = <Check className="h-6 w-6 shrink-0 text-accent-300" />;

// Laundry app → Inspection → a To vendor batch → Send to vendor (James, 2026-12-07), based on the admin's Outsourcing
// form, as steps: 1 vendor (the services' usual vendor first; not Suppliers) → 2 services (the ones this vendor does;
// the batch's preselected) → 3 going out (the vendor's usual way preselected) → 4 when: now or a later day → 5 coming
// back, and expected back (the day it goes + the services' turnaround with this vendor, else the vendor's usual;
// changeable) → 6 labels: print the vendor label (optional, Skip: James, 2026-12-07; a labels section comes later) →
// 7 check, with their reference. Save calls onSubmit; Back on
// the first step calls onCancel.
export function SendSteps({ batch, order, clientJob, clientName, busy = false, onSubmit, onCancel }: {
  batch: Batch;
  order?: WorkOrder;
  clientJob?: ClientJob;
  clientName?: string;
  busy?: boolean;
  onSubmit: (values: SendValues) => void;
  onCancel: () => void;
}) {
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: designs = [] } = labelHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const outsourced = outsourcedServiceIds(batch, serviceById);
  const suggested = suggestedVendorId(outsourced, serviceById);
  const today = toDayString(new Date());

  const [step, setStep] = useState<Step>('vendor');
  const [vendorId, setVendorId] = useState('');
  const [serviceIds, setServiceIds] = useState<string[] | null>(null); // null = not chosen yet: the batch's outsourced ones
  const [goingOut, setGoingOut] = useState<VendorGoingOut | null>(null);
  const [now, setNow] = useState<boolean | null>(null);
  const [goingOutDate, setGoingOutDate] = useState('');
  const [comingBack, setComingBack] = useState<VendorComingBack | null>(null);
  const [expectedBack, setExpectedBack] = useState(''); // '' = worked out from the turnaround
  const [reference, setReference] = useState('');
  const [labelCount, setLabelCount] = useState(1); // Labels (packages) to print: 1/3, 2/3… on a design with the count

  const vendor = vendors.find((entry) => entry.id === vendorId);
  // The services this vendor does (James, 2026-12-07); the batch's outsourced ones among them start ticked
  const available = vendor ? vendorServiceIds(vendor, services) : [];
  const chosenServices = serviceIds ?? outsourced.filter((id) => available.includes(id));
  const goingDay = now ? today : goingOutDate;
  const shownVendors = vendors.filter((entry) => entry.status !== 'inactive' && entry.type !== 'machine-service').sort((a, b) => Number(b.id === suggested) - Number(a.id === suggested) || a.name.localeCompare(b.name));
  const shownServices = services.filter((service) => available.includes(service.id) && (service.status !== 'inactive' || chosenServices.includes(service.id)));
  const turnaround = turnaroundFor(vendor, chosenServices, serviceById);
  const items = itemCount(batch.itemLines ?? []);
  const position = STEPS.indexOf(step);
  const back = () => (position === 0 ? onCancel() : setStep(STEPS[position - 1]));

  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Send to vendor"
      icon={Send}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${position + 1} of ${STEPS.length} · ${STEP_NAMES[step]}`}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'vendor') {
    return page(
      `Which vendor is ${batch.name} going to?`,
      shownVendors.length ? (
        <TouchGrid>
          {shownVendors.map((entry) => (
            <TouchCard
              key={entry.id}
              title={entry.name}
              subtitle={[entry.id === suggested && 'Usual for these services', entry.turnaroundDays && `Usually ${plural(entry.turnaroundDays, 'day')}`].filter(Boolean).join(' · ') || undefined}
              icon={Handshake}
              badge={vendorId === entry.id ? tick : undefined}
              onClick={() => {
                // Choosing a vendor fills in its usual arrangements (changeable on the next steps)
                if (entry.id !== vendorId) {
                  setGoingOut(entry.goingOut);
                  setComingBack(entry.comingBack);
                  setServiceIds(null);
                  setExpectedBack('');
                }
                setVendorId(entry.id);
                setStep('services');
              }}
            />
          ))}
        </TouchGrid>
      ) : (
        <p className="text-accent-300">There are no vendors yet. Add them in the admin app (Vendors).</p>
      ),
    );
  }

  if (step === 'services') {
    return page(
      'What will they do?',
      <>
        <p className="text-sm text-accent-300">
          {shownServices.length
            ? `What ${vendor?.name ?? 'they'} can do. Tap to choose. Optional: leave empty if you’re not sure.`
            : `No services are set up for ${vendor?.name ?? 'this vendor'} yet (admin: a service's Done by, or the vendor's prices). You can go on without.`}
        </p>
        <TouchGrid>
          {shownServices.map((service) => (
            <TouchCard
              key={service.id}
              title={service.name}
              icon={PackageCheck}
              badge={chosenServices.includes(service.id) ? tick : undefined}
              onClick={() => {
                setServiceIds(toggleIn(chosenServices, service.id));
                setExpectedBack(''); // The turnaround may change
              }}
            />
          ))}
        </TouchGrid>
        <TouchButton icon={ArrowRight} wide onClick={() => setStep('going')}>
          Next{chosenServices.length ? `: ${plural(chosenServices.length, 'service')}` : ''}
        </TouchButton>
      </>,
    );
  }

  if (step === 'going') {
    return page(
      `How does it get to ${vendor?.name ?? 'them'}?`,
      <TouchGrid>
        {GOING.map((option) => (
          <TouchCard
            key={option.value}
            title={goingOutLabel(option.value)}
            subtitle={`${option.subtitle}${vendor?.goingOut === option.value ? ' · their usual' : ''}`}
            icon={option.icon}
            badge={goingOut === option.value ? tick : undefined}
            onClick={() => {
              setGoingOut(option.value);
              setStep('when');
            }}
          />
        ))}
      </TouchGrid>,
    );
  }

  if (step === 'when') {
    const doing = goingOut === 'we-deliver' ? 'delivered' : 'collected';
    return page(
      goingOut === 'we-deliver' ? 'When do we deliver it?' : 'When do they collect it?',
      <>
        <TouchGrid>
          <TouchCard
            title="Now"
            subtitle={`It’s being ${doing} now: it goes At vendor when you save`}
            icon={Zap}
            badge={now === true ? tick : undefined}
            onClick={() => {
              setNow(true);
              setExpectedBack('');
              setStep('coming');
            }}
          />
          <TouchCard title="Later" subtitle={`Choose the day. Confirm it’s ${doing} when it happens`} icon={CalendarDays} badge={now === false ? tick : undefined} onClick={() => setNow(false)} />
        </TouchGrid>
        {now === false && (
          <>
            <Field label="Day">
              <Input
                type="date"
                min={today}
                value={goingOutDate}
                onChange={(e) => {
                  setGoingOutDate(e.target.value);
                  setExpectedBack('');
                }}
                className="py-3 text-base"
              />
            </Field>
            <TouchButton icon={ArrowRight} wide disabled={!goingOutDate || goingOutDate < today} onClick={() => setStep('coming')}>
              Next
            </TouchButton>
          </>
        )}
      </>,
    );
  }

  if (step === 'coming') {
    const expected = expectedBack || expectedBackFor(goingDay, turnaround) || '';
    return page(
      'How does it come back?',
      <>
        <TouchGrid>
          {COMING.map((option) => (
            <TouchCard
              key={option.value}
              title={comingBackLabel(option.value)}
              subtitle={`${option.subtitle}${vendor?.comingBack === option.value ? ' · their usual' : ''}`}
              icon={option.icon}
              badge={comingBack === option.value ? tick : undefined}
              onClick={() => setComingBack(option.value)}
            />
          ))}
        </TouchGrid>
        <Field label="Expected back" hint={turnaround ? `${plural(turnaround, 'day')} from the day it goes, their usual turnaround${chosenServices.length ? ' for these services' : ''}` : 'Optional'}>
          <Input type="date" min={goingDay} value={expected} onChange={(e) => setExpectedBack(e.target.value)} className="py-3 text-base" />
        </Field>
        <TouchButton
          icon={ArrowRight}
          wide
          disabled={!comingBack}
          onClick={() => {
            setExpectedBack(expected);
            setStep('labels');
          }}
        >
          Next
        </TouchButton>
      </>,
    );
  }

  if (step === 'labels') {
    // The vendor label for this batch, as the admin's Outsourcing section prints it (the record isn't saved yet)
    const labels = vendorLabels([{ id: 'new', batchId: batch.id, vendorId }], new Map([[batch.id, batch]]), new Map([[vendorId, vendor?.name ?? '']]), order, labelNames(clientName, clientJob), designs, labelCount);
    return page(
      'Print the vendor label?',
      <>
        <p className="text-sm text-accent-300">Optional. Choose the label and print it, or skip this step.</p>
        {labels.length > 0 && (
          <TouchCounter label="How many labels?" hint="One for each bag or package going out" value={labelCount} max={50} onChange={(value) => setLabelCount(Math.max(1, value))} />
        )}
        {labels.length ? (
          <div className="rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
            <LabelPrintPicker labels={labels} />
          </div>
        ) : (
          <p className="text-accent-300">There’s no vendor label design yet (admin: Setup → Labels).</p>
        )}
        <TouchButton icon={labels.length ? SkipForward : ArrowRight} wide onClick={() => setStep('check')}>
          {labels.length ? 'Next (printed or skipped)' : 'Next'}
        </TouchButton>
      </>,
    );
  }

  const rows: [string, string][] = [
    ['Vendor', vendor?.name ?? ''],
    ['Items', plural(items, 'item')],
    ['Services', chosenServices.map((id) => serviceById.get(id)?.name).filter(Boolean).join(', ') || 'Not chosen'],
    ['Going out', `${goingOutLabel(goingOut)} · ${now ? 'now' : formatDueDate(goingOutDate)}`],
    ['Coming back', `${comingBackLabel(comingBack)}${expectedBack ? ` · expected ${formatDueDate(expectedBack)}` : ''}`],
  ];
  return page(
    `Check: ${batch.name} to ${vendor?.name ?? 'the vendor'}`,
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {rows.map(([label, value]) => (
          <p key={label} className="text-base text-accent-50">
            <span className="text-accent-300">{label}:</span> {value}
          </p>
        ))}
      </div>
      <Field label="Their reference" hint="Optional: their job or ticket number">
        <Input value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" className="py-3 text-base" />
      </Field>
      <TouchButton
        icon={now ? Send : Check}
        wide
        disabled={busy || !vendorId || !goingOut || !comingBack}
        onClick={() =>
          goingOut &&
          comingBack &&
          onSubmit({ vendorId, serviceIds: chosenServices, goingOut, comingBack, goingOutDate: goingDay, expectedBackDate: expectedBack || null, vendorReference: reference, now: Boolean(now) })
        }
      >
        {busy ? 'Saving…' : now ? `Send to ${vendor?.name ?? 'vendor'} now` : `Save: ${goingOut === 'we-deliver' ? 'we deliver' : 'they collect'} ${formatDueDate(goingOutDate)}`}
      </TouchButton>
    </>,
  );
}
