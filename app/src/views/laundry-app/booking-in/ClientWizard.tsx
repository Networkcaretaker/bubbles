import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Briefcase, Building2, Check, FilePlus, UserPlus } from 'lucide-react';
import type { ClientType, JobType, PaymentTerms } from '../../../types/client_interface';
import type { ContactRole } from '../../../types/contact_interface';
import type { Address } from '../../../types/shared_interface';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Field, FieldRow, Input, Select } from '../../../components/ui/Form';
import { AddressFields } from '../../../components/forms/AddressFields';
import {
  CLIENT_TYPE_ICONS,
  CLIENT_TYPE_OPTIONS,
  CONTACT_ROLE_OPTIONS,
  contactRoleLabel,
  jobTypeEmoji,
  jobTypeName,
  PAYMENT_DAY_OPTIONS,
  PAYMENT_TERMS_OPTIONS,
  clientTypeLabel,
  formatPaymentTerms,
  paymentDayFromText,
} from '../../../functions/client_functions';
import { formatAddress, isValidEmail } from '../../../functions/shared_functions';
import { clientHooks } from '../../../hooks/clientHooks';
import { JobFields } from './Parts';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';

// Booking In → New Order → New Client, step 2 (Feature Phase 9, James 2026-12-04): the admin Add client wizard's
// steps (views/clients/ClientWizard.tsx) in the laundry app's style:
//   type → name → contact → address → billing → Client Job → contact person → their role → review → save.
// Unlike the admin wizard the Client Job is required (a work order needs one). The role step only shows with a
// contact person. Optional steps' main button says Skip until something is filled in. Review: tap a part to change
// it, then "Back to review". Nothing is saved until Save client, which saves the client (Active), the job (Pending
// until its first work order) and any contact person in one write, then opens New Order step 3 for the new job
// (New work order / Clone), skipping the choose-a-job step.

type Step = 'type' | 'name' | 'contact' | 'address' | 'billing' | 'job' | 'person' | 'role' | 'review';

const STEPS: { step: Step; label: string; title: string }[] = [
  { step: 'type', label: 'Type', title: 'What kind of client?' },
  { step: 'name', label: 'Name', title: 'What is their name?' },
  { step: 'contact', label: 'Contact', title: 'How can we reach them?' },
  { step: 'address', label: 'Address', title: 'Where are they?' },
  { step: 'billing', label: 'Billing', title: 'How do they pay?' },
  { step: 'job', label: 'Client Job', title: 'Their Client Job' },
  { step: 'person', label: 'Contact person', title: 'Add a contact person?' },
  { step: 'role', label: 'Role', title: 'What is their role?' },
  { step: 'review', label: 'Review', title: 'Check and save' },
];

const NEXT: Partial<Record<Step, Step>> = { type: 'name', name: 'contact', contact: 'address', address: 'billing', billing: 'job', job: 'person', person: 'role', role: 'review' };

interface Values {
  clientType: ClientType | null;
  name: string;
  phone: string;
  email: string;
  address: Address;
  paymentTerms: PaymentTerms;
  paymentDay: string; // '' until chosen; "1"…"28" or "last"
  taxId: string;
  invoiceName: string;
  invoiceEmail: string;
  jobName: string;
  jobType: JobType | null;
  personName: string; // A contact person at the client: none when the name is empty
  personEmail: string;
  personPhone: string;
  personRole: ContactRole | null;
}

const EMPTY: Values = {
  clientType: null,
  name: '',
  phone: '',
  email: '',
  address: {},
  paymentTerms: 'on-receipt',
  paymentDay: '',
  taxId: '',
  invoiceName: '',
  invoiceEmail: '',
  jobName: '',
  jobType: null,
  personName: '',
  personEmail: '',
  personPhone: '',
  personRole: null,
};

const hasAddress = (address: Address) => Object.values(address).some((part) => part?.trim());
const hasBilling = (values: Values) =>
  values.paymentTerms !== 'on-receipt' || Boolean(values.taxId.trim() || values.invoiceName.trim() || values.invoiceEmail.trim());

const selectedMark = <Check className="h-6 w-6 shrink-0 text-accent-300" />;
const emoji = (text: string) => <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-2xl">{text}</div>;

// from = where it was opened (James, 2026-12-06): booking-in (above), or clients (Laundry app → Clients → Add client):
// there the Client Job is optional (without one the client is a Prospect), and after Save a "client added" screen
// offers a work order for the new job (Booking In's New Order step 3), adding a job, or their page.
export default function NewClientWizard({ from = 'booking-in' }: { from?: 'booking-in' | 'clients' }) {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const base = `/laundry-app/${staffId}`;
  const bookingIn = `${base}/booking-in`;
  const jobOptional = from === 'clients';
  const exitTo = from === 'clients' ? `${base}/clients/new` : `${bookingIn}/new-client`;
  const [saved, setSaved] = useState<{ clientId: string; jobId: string | null; name: string; jobName: string } | null>(null);
  const createClient = clientHooks.useCreateFromWizard();

  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<{ name?: string; email?: string; invoiceEmail?: string; paymentDay?: string; jobName?: string; jobType?: string; personEmail?: string }>({});
  const [history, setHistory] = useState<Step[]>(['type']); // The steps shown, so Back retraces them
  const step = history[history.length - 1];
  const fromReview = history.length > 1 && history[history.length - 2] === 'review';

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));
  const hasPerson = Boolean(values.personName.trim());
  const hasJobStarted = Boolean(values.jobName.trim() || values.jobType); // A job is being added (then both are needed)
  const started = values.clientType !== null || values.name.trim() !== '';

  const go = (next: Step) => setHistory((current) => [...current, next]);
  const back = async () => {
    setErrors({});
    if (history.length > 1) {
      setHistory((current) => current.slice(0, -1));
      return;
    }
    if (started && !(await confirmDialog({ title: 'Discard this new client?', message: 'Nothing has been saved yet.', confirmLabel: 'Discard', danger: true }))) return;
    navigate(exitTo);
  };

  // Next step, or back to the review when a part was opened from there
  const moveOn = () => {
    setErrors({});
    if (fromReview) setHistory((current) => current.slice(0, -1));
    else if (step === 'person' && !values.personName.trim()) go('review'); // No contact person: no role to choose
    else if (NEXT[step]) go(NEXT[step] as Step);
  };

  // Checks for the steps with something to check; true = fine to move on
  const check = (): boolean => {
    const next: typeof errors = {};
    if (step === 'name' && !values.name.trim()) next.name = 'Enter the client’s name';
    if (step === 'contact' && values.email.trim() && !isValidEmail(values.email)) next.email = 'Enter a valid email address';
    if (step === 'billing') {
      if (values.paymentTerms === 'fixed-date' && !values.paymentDay) next.paymentDay = 'Choose the day they pay';
      if (values.invoiceEmail.trim() && !isValidEmail(values.invoiceEmail)) next.invoiceEmail = 'Enter a valid email address';
    }
    if (step === 'job' && (!jobOptional || hasJobStarted)) {
      if (!values.jobName.trim()) next.jobName = 'Enter the job’s name';
      if (!values.jobType) next.jobType = 'Choose the job’s type';
    }
    if (step === 'person' && values.personEmail.trim() && !isValidEmail(values.personEmail)) next.personEmail = 'Enter a valid email address';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitStep = (event: FormEvent) => {
    event.preventDefault();
    if (check()) moveOn();
  };

  const save = async () => {
    if ((!jobOptional || hasJobStarted) && (!values.jobName.trim() || !values.jobType)) {
      go('job');
      return;
    }
    let created;
    try {
      created = await createClient.mutateAsync({
        job: values.jobType && values.jobName.trim() ? { name: values.jobName.trim(), jobType: values.jobType } : null,
        contact: hasPerson
          ? { name: values.personName.trim(), email: values.personEmail.trim(), phone: values.personPhone.trim(), role: values.personRole }
          : null,
        client: {
          name: values.name.trim(),
          clientType: values.clientType ?? 'other',
          status: values.jobType && values.jobName.trim() ? 'active' : 'prospect', // Active with a Client Job
          phone: values.phone.trim(),
          email: values.email.trim(),
          address: values.address,
          paymentTerms: values.paymentTerms,
          paymentDay: values.paymentTerms === 'fixed-date' ? paymentDayFromText(values.paymentDay) : null,
          taxId: values.taxId.trim().toUpperCase().replace(/\s+/g, ''),
          invoiceName: values.invoiceName.trim(),
          invoiceEmail: values.invoiceEmail.trim(),
        },
      });
    } catch {
      return; // The error message is shown automatically; stay on the review
    }
    toast.success(`${values.name.trim()} added`);
    if (from === 'clients') {
      // The "client added" screen, with what to do next
      setSaved({ clientId: created.client.id, jobId: created.job?.id ?? null, name: created.client.name, jobName: created.job?.name ?? '' });
      return;
    }
    // On to New Order step 3 for the new job; Back from there goes to the client's jobs, not into this wizard
    navigate(`${bookingIn}/new/${created.client.id}/${created.job?.id ?? ''}`, { replace: true });
  };

  // From Clients, once saved: a work order for the new job (or a job first, for a Prospect), or their page
  if (saved) {
    const clientPage = `${base}/clients/${saved.clientId}`;
    return (
      <AppPage title="Client added" icon={UserPlus} subtitle={<p className="truncate text-xs font-medium text-accent-300">What next?</p>} back={`${base}/clients`}>
        <div className="space-y-1">
          <p className="text-2xl font-bold text-white">{saved.name} is added</p>
          <p className="text-sm text-accent-300">{saved.jobId ? `With their Client Job, ${saved.jobName}.` : 'As a Prospect: add a Client Job when they have one.'}</p>
        </div>
        <TouchGrid>
          {saved.jobId ? (
            <TouchCard to={`${bookingIn}/new/${saved.clientId}/${saved.jobId}`} title="New work order" subtitle={`For ${saved.jobName}`} icon={FilePlus} />
          ) : (
            <TouchCard to={`${clientPage}/new-job`} title="Add a Client Job" subtitle="The villa, yacht or property" icon={Briefcase} />
          )}
          <TouchCard to={clientPage} title={`Open ${saved.name}`} subtitle="Their Client Jobs" icon={Building2} />
        </TouchGrid>
      </AppPage>
    );
  }

  // ---------- The buttons under each step ----------

  // On a step that can be skipped, the main button says Skip until something is filled in
  const nextButton = (filled = true) => (
    <TouchButton type="submit" icon={fromReview ? Check : ArrowRight} wide>
      {fromReview ? 'Back to review' : filled ? 'Next' : 'Skip'}
    </TouchButton>
  );

  // ---------- The steps ----------

  let content: ReactNode;
  let isForm = true;
  let hint: string | undefined;

  switch (step) {
    case 'type':
      isForm = false;
      hint = 'Tap one to choose it.';
      content = (
        <>
          <TouchGrid>
            {CLIENT_TYPE_OPTIONS.map((option) => (
              <TouchCard
                key={option.value}
                title={option.label}
                avatar={emoji(CLIENT_TYPE_ICONS[option.value])}
                badge={values.clientType === option.value ? selectedMark : undefined}
                onClick={() => {
                  set('clientType', option.value);
                  moveOn();
                }}
              />
            ))}
          </TouchGrid>
          {values.clientType && fromReview && (
            <TouchButton icon={Check} wide onClick={moveOn}>
              Back to review
            </TouchButton>
          )}
        </>
      );
      break;

    case 'name':
      hint = 'As you call them day to day. A different legal name for invoices can go in Billing.';
      content = (
        <>
          <Field label="Name" required error={errors.name}>
            <Input
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Villa Sol or First Impressions"
              autoFocus
              autoComplete="off"
              className="py-3 text-base"
              aria-invalid={Boolean(errors.name)}
            />
          </Field>
          {nextButton()}
        </>
      );
      break;

    case 'contact':
      hint = 'Optional: skip it if you don’t have them yet.';
      content = (
        <>
          <Field label="Phone" hint="With the country code for WhatsApp, e.g. +44 7700 900123 (Spanish numbers work without it)">
            <Input type="tel" inputMode="tel" value={values.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="off" autoFocus className="py-3 text-base" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input
              type="email"
              inputMode="email"
              value={values.email}
              onChange={(e) => set('email', e.target.value)}
              autoComplete="off"
              className="py-3 text-base"
              aria-invalid={Boolean(errors.email)}
            />
          </Field>
          {nextButton(Boolean(values.phone.trim() || values.email.trim()))}
        </>
      );
      break;

    case 'address':
      hint = 'Optional. Client Jobs (a villa, a yacht…) have their own addresses.';
      content = (
        <>
          <AddressFields value={values.address} onChange={(address) => set('address', address)} />
          {nextButton(hasAddress(values.address))}
        </>
      );
      break;

    case 'billing':
      hint = 'Optional. Leave it as it is for a client who pays each invoice when they get it.';
      content = (
        <>
          <TouchGrid>
            {PAYMENT_TERMS_OPTIONS.map((option) => (
              <TouchCard
                key={option.value}
                title={option.label}
                subtitle={option.description}
                badge={values.paymentTerms === option.value ? selectedMark : undefined}
                onClick={() => set('paymentTerms', option.value)}
              />
            ))}
          </TouchGrid>
          {values.paymentTerms === 'fixed-date' && (
            <Field label="Day of the month they pay" required error={errors.paymentDay}>
              <Select
                placeholder="Choose…"
                options={PAYMENT_DAY_OPTIONS}
                value={values.paymentDay}
                onChange={(e) => set('paymentDay', e.target.value)}
                aria-invalid={Boolean(errors.paymentDay)}
              />
            </Field>
          )}
          <FieldRow>
            <Field label="Tax number (NIF / CIF / VAT)" hint="Needed for a full invoice">
              <Input value={values.taxId} onChange={(e) => set('taxId', e.target.value)} placeholder="e.g. B12345678" autoComplete="off" className="py-3 text-base" />
            </Field>
            <Field label="Name on invoices" hint="The legal name, if different">
              <Input value={values.invoiceName} onChange={(e) => set('invoiceName', e.target.value)} autoComplete="off" className="py-3 text-base" />
            </Field>
          </FieldRow>
          <Field label="Invoice email" error={errors.invoiceEmail} hint="If empty: the Billing contact’s email, then the client’s email">
            <Input
              type="email"
              inputMode="email"
              value={values.invoiceEmail}
              onChange={(e) => set('invoiceEmail', e.target.value)}
              autoComplete="off"
              className="py-3 text-base"
              aria-invalid={Boolean(errors.invoiceEmail)}
            />
          </Field>
          {nextButton(hasBilling(values))}
        </>
      );
      break;

    case 'job':
      hint = jobOptional
        ? 'Optional: the villa, yacht or property their laundry comes from. Without one they’re saved as a Prospect.'
        : 'Needed for the work order: the villa, yacht or property their laundry comes from.';
      content = (
        <>
          <JobFields name={values.jobName} jobType={values.jobType} onName={(name) => set('jobName', name)} onType={(jobType) => set('jobType', jobType)} errors={errors} />
          {nextButton(!jobOptional || hasJobStarted)}
        </>
      );
      break;

    case 'person':
      hint = 'Optional. Someone you deal with there, e.g. the owner, the captain or the property manager.';
      content = (
        <>
          <Field label="Name">
            <Input value={values.personName} onChange={(e) => set('personName', e.target.value)} autoComplete="off" autoFocus className="py-3 text-base" />
          </Field>
          <FieldRow>
            <Field label="Phone">
              <Input type="tel" inputMode="tel" value={values.personPhone} onChange={(e) => set('personPhone', e.target.value)} autoComplete="off" className="py-3 text-base" />
            </Field>
            <Field label="Email" error={errors.personEmail}>
              <Input
                type="email"
                inputMode="email"
                value={values.personEmail}
                onChange={(e) => set('personEmail', e.target.value)}
                autoComplete="off"
                className="py-3 text-base"
                aria-invalid={Boolean(errors.personEmail)}
              />
            </Field>
          </FieldRow>
          {nextButton(hasPerson)}
        </>
      );
      break;

    case 'role':
      isForm = false;
      hint = `${values.personName.trim()} at ${values.name.trim()}. Tap one to choose it.`;
      content = (
        <>
          <div className="grid grid-cols-2 gap-3">
            {CONTACT_ROLE_OPTIONS.map((option) => (
              <TouchButton
                key={option.value}
                variant={values.personRole === option.value ? 'primary' : 'secondary'}
                onClick={() => {
                  set('personRole', option.value);
                  moveOn();
                }}
              >
                {option.label}
              </TouchButton>
            ))}
          </div>
          <TouchButton icon={fromReview ? Check : ArrowRight} wide variant="secondary" onClick={moveOn}>
            {fromReview ? 'Back to review' : values.personRole ? 'Next' : 'Skip'}
          </TouchButton>
        </>
      );
      break;

    case 'review':
      isForm = false;
      hint = 'Tap a part to change it.';
      content = (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Type" onEdit={() => go('type')}>
              {values.clientType ? `${CLIENT_TYPE_ICONS[values.clientType]} ${clientTypeLabel(values.clientType)}` : <Empty />}
            </ReviewRow>
            <ReviewRow label="Name" onEdit={() => go('name')}>
              {values.name.trim()}
            </ReviewRow>
            <ReviewRow label="Contact" onEdit={() => go('contact')}>
              {values.phone.trim() || values.email.trim() ? [values.phone.trim(), values.email.trim()].filter(Boolean).join(' · ') : <Empty />}
            </ReviewRow>
            <ReviewRow label="Address" onEdit={() => go('address')}>
              {hasAddress(values.address) ? formatAddress(values.address) : <Empty />}
            </ReviewRow>
            <ReviewRow label="Billing" onEdit={() => go('billing')}>
              {[
                formatPaymentTerms({
                  paymentTerms: values.paymentTerms,
                  paymentDay: values.paymentTerms === 'fixed-date' ? paymentDayFromText(values.paymentDay) : null,
                }),
                values.taxId.trim() && `Tax ${values.taxId.trim().toUpperCase()}`,
                values.invoiceName.trim(),
                values.invoiceEmail.trim(),
              ]
                .filter(Boolean)
                .join(' · ')}
            </ReviewRow>
            <ReviewRow label="Client Job" onEdit={() => go('job')}>
              {values.jobName.trim() && values.jobType ? `${jobTypeEmoji(values.jobType)} ${values.jobName.trim()} · ${jobTypeName(values.jobType)}` : jobOptional ? <Empty>None: saved as a Prospect</Empty> : <Empty>Needed</Empty>}
            </ReviewRow>
            <ReviewRow label="Contact person" onEdit={() => go('person')}>
              {hasPerson ? [values.personName.trim(), values.personPhone.trim(), values.personEmail.trim()].filter(Boolean).join(' · ') : <Empty />}
            </ReviewRow>
            {hasPerson && (
              <ReviewRow label="Their role" onEdit={() => go('role')}>
                {values.personRole ? contactRoleLabel(values.personRole) : <Empty>No role</Empty>}
              </ReviewRow>
            )}
          </div>
          <TouchButton icon={Check} wide disabled={createClient.isPending} onClick={save}>
            {createClient.isPending ? 'Saving…' : 'Save client'}
          </TouchButton>
        </>
      );
      break;
  }

  const shownSteps = STEPS.filter((entry) => entry.step !== 'role' || hasPerson);
  const position = shownSteps.findIndex((entry) => entry.step === step);
  const current = shownSteps[position] ?? STEPS[0];

  return (
    <AppPage
      title="New Client"
      icon={UserPlus}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Step {position + 1} of {shownSteps.length} · {current.label}</p>}
      back={back}
    >
      <div className="space-y-1">
        <p className="text-2xl font-bold text-white">{current.title}</p>
        {hint && <p className="text-sm text-accent-300">{hint}</p>}
      </div>
      {isForm ? (
        <form onSubmit={submitStep} noValidate className="space-y-4">
          {content}
        </form>
      ) : (
        <div className="space-y-4">{content}</div>
      )}
    </AppPage>
  );
}

// One part of the review: tap it to change it
function ReviewRow({ label, onEdit, children }: { label: string; onEdit: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="min-h-[72px] w-full rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4 text-left transition hover:border-accent-300 active:scale-[0.98]"
    >
      <p className="text-sm font-medium text-accent-400">{label}</p>
      <p className="text-base text-white">{children}</p>
    </button>
  );
}

function Empty({ children = 'Skipped' }: { children?: ReactNode }) {
  return <span className="italic text-accent-300/70">{children}</span>;
}
