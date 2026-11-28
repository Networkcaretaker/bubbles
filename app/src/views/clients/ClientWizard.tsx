import { useState } from 'react';
import { Briefcase, ClipboardList, Info, Plus } from 'lucide-react';
import type { ClientType, JobType, PaymentTerms } from '../../types/client_interface';
import type { ContactRole } from '../../types/contact_interface';
import type { Address } from '../../types/shared_interface';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import {
  WizardButton,
  WizardChoice,
  WizardChoices,
  WizardDone,
  WizardEmpty,
  WizardReviewRow,
  WizardScreen,
} from '../../components/wizard/WizardScreen';
import { useWizardSteps } from '../../components/wizard/useWizardSteps';
import {
  CLIENT_TYPE_ICONS,
  CLIENT_TYPE_OPTIONS,
  CONTACT_ROLE_OPTIONS,
  contactRoleLabel,
  JOB_TYPE_OPTIONS,
  jobTypeName,
  PAYMENT_DAY_OPTIONS,
  PAYMENT_TERMS_OPTIONS,
  clientTypeLabel,
  formatPaymentTerms,
  paymentDayFromText,
} from '../../functions/client_functions';
import { formatAddress, isValidEmail } from '../../functions/shared_functions';
import { clientHooks } from '../../hooks/clientHooks';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';

// Add client, step by step (Clients → + → New client (wizard)). Built for phones; the usual form stays as it is.
//
//   type → name → contact (phone, email) → address → billing → first Client Job → contact person → their role
//   → review → save → done. The role step only shows when a contact person was added.
//   Only the type and name are needed: the other steps can be skipped (their main button says Skip until
//   something is filled in). The client is saved once, from the review step; nothing is saved before that.
//   A Client Job (name and type) and a contact person (name, email, phone, role) added here are saved with the
//   client in the same write; the job as Pending until its first work order.
//   The client is saved Active with a Client Job, Prospect without one (it becomes Active when a job is added).
//   Review: tap a part to change it, then "Back to review".
//   Done: open the client, start a work order (with a Client Job) or add a Client Job (without one), add another
//   client, or close.

// contact = the client's own phone and email; person = a contact person at the client, role = their role there
type Step = 'type' | 'name' | 'contact' | 'address' | 'billing' | 'job' | 'person' | 'role' | 'review' | 'done';

// The steps the progress bar counts (done isn't one)
const PROGRESS: { step: Step; label: string }[] = [
  { step: 'type', label: 'Type' },
  { step: 'name', label: 'Name' },
  { step: 'contact', label: 'Contact' },
  { step: 'address', label: 'Address' },
  { step: 'billing', label: 'Billing' },
  { step: 'job', label: 'Client Job' },
  { step: 'person', label: 'Contact person' },
  { step: 'role', label: 'Role' },
  { step: 'review', label: 'Review' },
];

const STEP_TITLES: Record<Step, string> = {
  type: 'What kind of client?',
  name: 'What is their name?',
  contact: 'How can we reach them?',
  address: 'Where are they?',
  billing: 'How do they pay?',
  job: 'Add their first Client Job?',
  person: 'Add a contact person?',
  role: 'What is their role?',
  review: 'Check and save',
  done: 'Client added',
};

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
  jobName: string; // The first Client Job: none when the name is empty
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

export function ClientWizard({ onClose }: { onClose: () => void }) {
  const createClient = clientHooks.useCreateFromWizard();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<{ name?: string; email?: string; invoiceEmail?: string; paymentDay?: string; jobType?: string; personEmail?: string }>({});
  const [saved, setSaved] = useState<{ id: string; name: string; jobId: string | null } | null>(null);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));
  const started = values.clientType !== null || values.name.trim() !== '';
  const hasPerson = Boolean(values.personName.trim());

  const wizard = useWizardSteps<Step>('type', {
    onClose,
    // Anything typed in and not saved yet would be lost
    confirmClose: async () =>
      saved || !started
        ? true
        : confirmDialog({ title: 'Discard this new client?', message: 'Nothing has been saved yet.', confirmLabel: 'Discard', danger: true }),
  });
  const { step } = wizard;
  const fromReview = wizard.cameFrom('review');

  // Next step, or back to the review when a part was opened from there
  const moveOn = () => {
    setErrors({});
    if (fromReview) wizard.back();
    else if (step === 'person' && !values.personName.trim()) wizard.go('review'); // No contact person: no role to choose
    else if (NEXT[step]) wizard.go(NEXT[step] as Step);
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
    if (step === 'job' && values.jobName.trim() && !values.jobType) next.jobType = 'Choose the job’s type';
    if (step === 'person' && values.personEmail.trim() && !isValidEmail(values.personEmail)) next.personEmail = 'Enter a valid email address';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitStep = () => {
    if (check()) moveOn();
  };

  const save = async () => {
    let created;
    try {
      created = await createClient.mutateAsync({
        job: values.jobName.trim() && values.jobType ? { name: values.jobName.trim(), jobType: values.jobType } : null,
        contact: hasPerson
          ? { name: values.personName.trim(), email: values.personEmail.trim(), phone: values.personPhone.trim(), role: values.personRole }
          : null,
        client: {
          name: values.name.trim(),
          clientType: values.clientType ?? 'other',
          // Active once it has a Client Job; until then a Prospect
          status: values.jobName.trim() && values.jobType ? 'active' : 'prospect',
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
    toast.success(`${[values.name.trim(), created.job?.name, created.contact?.name].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')} added`);
    setSaved({ id: created.client.id, name: values.name.trim(), jobId: created.job?.id ?? null });
    wizard.reset(['done']); // Previous can't go back into a saved client
  };

  const addAnother = () => {
    setValues(EMPTY);
    setErrors({});
    setSaved(null);
    wizard.reset(['type']);
  };

  // ---------- The bottom bar ----------

  const previous = wizard.canGoBack ? (
    <WizardButton onClick={wizard.back}>Previous</WizardButton>
  ) : (
    <WizardButton onClick={wizard.close}>Cancel</WizardButton>
  );
  // On a step that can be skipped, the main button says Skip until something is filled in
  const nextButton = (filled: boolean) => (
    <WizardButton primary submit>
      {fromReview ? 'Back to review' : filled ? 'Next' : 'Skip'}
    </WizardButton>
  );

  // ---------- The steps ----------

  let content;
  let actions;
  let hint: string | undefined;
  let isForm = false;

  switch (step) {
    case 'type':
      hint = 'Tap one to choose it.';
      content = (
        <WizardChoices columns={3}>
          {CLIENT_TYPE_OPTIONS.map((option) => (
            <WizardChoice
              key={option.value}
              label={option.label}
              emoji={CLIENT_TYPE_ICONS[option.value]}
              selected={values.clientType === option.value}
              onClick={() => {
                set('clientType', option.value);
                moveOn();
              }}
            />
          ))}
        </WizardChoices>
      );
      actions = (
        <>
          {previous}
          {values.clientType && (
            <WizardButton primary onClick={moveOn}>
              {fromReview ? 'Back to review' : 'Next'}
            </WizardButton>
          )}
        </>
      );
      break;

    case 'name':
      isForm = true;
      hint = 'As you call them day to day. A different legal name for invoices can go in Billing.';
      content = (
        <Field label="Name" required error={errors.name}>
          <Input
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Villa Sol or First Impressions"
            autoFocus
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
      );
      actions = (
        <>
          {previous}
          <WizardButton primary submit>
            {fromReview ? 'Back to review' : 'Next'}
          </WizardButton>
        </>
      );
      break;

    case 'contact':
      isForm = true;
      hint = 'Optional: skip it if you don’t have them yet.';
      content = (
        <div className="space-y-3">
          <Field label="Phone" hint="With the country code for WhatsApp, e.g. +44 7700 900123 (Spanish numbers work without it)">
            <Input type="tel" inputMode="tel" value={values.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="off" autoFocus />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input
              type="email"
              inputMode="email"
              value={values.email}
              onChange={(e) => set('email', e.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(errors.email)}
            />
          </Field>
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton(Boolean(values.phone.trim() || values.email.trim()))}
        </>
      );
      break;

    case 'address':
      isForm = true;
      hint = 'Optional. Client Jobs (a villa, a yacht…) have their own addresses.';
      content = <AddressFields value={values.address} onChange={(address) => set('address', address)} />;
      actions = (
        <>
          {previous}
          {nextButton(hasAddress(values.address))}
        </>
      );
      break;

    case 'billing':
      isForm = true;
      hint = 'Optional. Leave it as it is for a client who pays each invoice when they get it.';
      content = (
        <div className="space-y-4">
          <WizardChoices>
            {PAYMENT_TERMS_OPTIONS.map((option) => (
              <WizardChoice
                key={option.value}
                label={option.label}
                description={option.description}
                selected={values.paymentTerms === option.value}
                onClick={() => set('paymentTerms', option.value)}
              />
            ))}
          </WizardChoices>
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
              <Input value={values.taxId} onChange={(e) => set('taxId', e.target.value)} placeholder="e.g. B12345678" autoComplete="off" />
            </Field>
            <Field label="Name on invoices" hint="The legal name, if different">
              <Input value={values.invoiceName} onChange={(e) => set('invoiceName', e.target.value)} autoComplete="off" />
            </Field>
          </FieldRow>
          <Field label="Invoice email" error={errors.invoiceEmail} hint="If empty: the Billing contact’s email, then the client’s email">
            <Input
              type="email"
              inputMode="email"
              value={values.invoiceEmail}
              onChange={(e) => set('invoiceEmail', e.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(errors.invoiceEmail)}
            />
          </Field>
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton(hasBilling(values))}
        </>
      );
      break;

    case 'job':
      isForm = true;
      hint = 'Optional. A villa, yacht or property their laundry comes from. It starts as Pending until its first work order.';
      content = (
        <div className="space-y-4">
          <Field label="Client Job name" hint="e.g. Villa Sol, MY Aurora, Apartment 3B">
            <Input value={values.jobName} onChange={(e) => set('jobName', e.target.value)} autoComplete="off" autoFocus />
          </Field>
          <div className="space-y-2">
            <p className="text-xs font-medium text-accent-400">Type</p>
            <WizardChoices columns={3}>
              {JOB_TYPE_OPTIONS.map((option) => (
                <WizardChoice
                  key={option.value}
                  label={jobTypeName(option.value)}
                  emoji={option.label.split(' ')[0]}
                  selected={values.jobType === option.value}
                  onClick={() => set('jobType', option.value)}
                />
              ))}
            </WizardChoices>
            {errors.jobType && <p className="text-xs text-danger-300">{errors.jobType}</p>}
          </div>
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton(Boolean(values.jobName.trim()))}
        </>
      );
      break;

    case 'person':
      isForm = true;
      hint = 'Optional. Someone you deal with there, e.g. the owner, the captain or the property manager.';
      content = (
        <div className="space-y-3">
          <Field label="Name">
            <Input value={values.personName} onChange={(e) => set('personName', e.target.value)} autoComplete="off" autoFocus />
          </Field>
          <FieldRow>
            <Field label="Phone">
              <Input type="tel" inputMode="tel" value={values.personPhone} onChange={(e) => set('personPhone', e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Email" error={errors.personEmail}>
              <Input
                type="email"
                inputMode="email"
                value={values.personEmail}
                onChange={(e) => set('personEmail', e.target.value)}
                autoComplete="off"
                aria-invalid={Boolean(errors.personEmail)}
              />
            </Field>
          </FieldRow>
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton(hasPerson)}
        </>
      );
      break;

    case 'role':
      hint = `${values.personName.trim()} at ${values.name.trim()}. Tap one to choose it.`;
      content = (
        <WizardChoices columns={3}>
          {CONTACT_ROLE_OPTIONS.map((option) => (
            <WizardChoice
              key={option.value}
              label={option.label}
              selected={values.personRole === option.value}
              onClick={() => {
                set('personRole', option.value);
                moveOn();
              }}
            />
          ))}
        </WizardChoices>
      );
      actions = (
        <>
          {previous}
          <WizardButton primary onClick={moveOn}>
            {fromReview ? 'Back to review' : values.personRole ? 'Next' : 'Skip'}
          </WizardButton>
        </>
      );
      break;

    case 'review':
      hint = 'Tap a part to change it.';
      content = (
        <div className="grid gap-2 sm:grid-cols-2">
          <WizardReviewRow label="Type" onEdit={() => wizard.go('type')}>
            {values.clientType ? `${CLIENT_TYPE_ICONS[values.clientType]} ${clientTypeLabel(values.clientType)}` : <WizardEmpty />}
          </WizardReviewRow>
          <WizardReviewRow label="Name" onEdit={() => wizard.go('name')}>
            {values.name.trim()}
          </WizardReviewRow>
          <WizardReviewRow label="Contact" onEdit={() => wizard.go('contact')}>
            {values.phone.trim() || values.email.trim() ? [values.phone.trim(), values.email.trim()].filter(Boolean).join(' · ') : <WizardEmpty />}
          </WizardReviewRow>
          <WizardReviewRow label="Address" onEdit={() => wizard.go('address')}>
            {hasAddress(values.address) ? formatAddress(values.address) : <WizardEmpty />}
          </WizardReviewRow>
          <WizardReviewRow label="Billing" onEdit={() => wizard.go('billing')}>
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
          </WizardReviewRow>
          <WizardReviewRow label="First Client Job" onEdit={() => wizard.go('job')}>
            {values.jobName.trim() && values.jobType ? (
              `${JOB_TYPE_OPTIONS.find((option) => option.value === values.jobType)?.label.split(' ')[0] ?? ''} ${values.jobName.trim()} · ${jobTypeName(values.jobType)} · Pending`
            ) : (
              <WizardEmpty />
            )}
          </WizardReviewRow>
          <WizardReviewRow label="Contact person" onEdit={() => wizard.go('person')}>
            {hasPerson ? [values.personName.trim(), values.personPhone.trim(), values.personEmail.trim()].filter(Boolean).join(' · ') : <WizardEmpty />}
          </WizardReviewRow>
          {hasPerson && (
            <WizardReviewRow label="Their role" onEdit={() => wizard.go('role')}>
              {values.personRole ? contactRoleLabel(values.personRole) : <WizardEmpty>No role</WizardEmpty>}
            </WizardReviewRow>
          )}
        </div>
      );
      actions = (
        <>
          {previous}
          <WizardButton primary onClick={save} disabled={createClient.isPending}>
            Save client
          </WizardButton>
        </>
      );
      break;

    case 'done':
      hint = undefined;
      content = saved && (
        <div className="space-y-4">
          <WizardDone title={`${saved.name} added`} message="What next?" />
          <WizardChoices columns={3}>
            <WizardChoice icon={Info} label="Open the client" description="Add contacts and Client Jobs" onClick={() => wizard.leave(`/clients/${saved.id}`)} />
            {/* A work order needs a Client Job: start one when a job was added, otherwise add the job first */}
            {saved.jobId ? (
              <WizardChoice
                icon={ClipboardList}
                label="New work order"
                description={`Start one for ${saved.name}`}
                onClick={() => wizard.leave(`/work-orders?new=1&clientId=${saved.id}&clientJobId=${saved.jobId}`)}
              />
            ) : (
              <WizardChoice
                icon={Briefcase}
                label="Add a Client Job"
                description="A villa, yacht or property, so work orders can start"
                onClick={() => wizard.leave(`/client-jobs?new=1&clientId=${saved.id}&client=${saved.id}`)}
              />
            )}
            <WizardChoice icon={Plus} label="Add another client" description="Start the wizard again" onClick={addAnother} />
          </WizardChoices>
        </div>
      );
      actions = <WizardButton onClick={wizard.close}>Close</WizardButton>;
      break;
  }

  const progressSteps = PROGRESS.filter((entry) => entry.step !== 'role' || hasPerson);
  const position = progressSteps.findIndex((entry) => entry.step === step);

  return (
    <WizardScreen
      title="Add client"
      stepTitle={STEP_TITLES[step]}
      progress={position >= 0 ? { index: position, total: progressSteps.length, label: progressSteps[position].label } : undefined}
      hint={hint}
      onClose={wizard.close}
      onSubmit={isForm ? submitStep : undefined}
      actions={actions}
      busy={createClient.isPending}
    >
      {content}
    </WizardScreen>
  );
}
