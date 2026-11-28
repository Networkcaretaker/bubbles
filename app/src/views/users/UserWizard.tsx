import { useState } from 'react';
import { Briefcase, Code, Crown, Info, Plus, Truck, UserRound, WashingMachine } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NameDisplay, UserRole } from '../../types/user_interface';
import { Field, FieldRow, Input } from '../../components/ui/Form';
import { WhatsApp } from '../../components/ui/IconSets';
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
import { NAME_DISPLAY_OPTIONS, ROLE_OPTIONS, displayNameFrom, roleLabel } from '../../functions/user_functions';
import { isValidEmail } from '../../functions/shared_functions';
import { userHooks } from '../../hooks/userHooks';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';

// Add user, step by step (Users → + → User wizard). Built for phones; the usual form stays as it is.
//
//   name → contact (email to sign in, phone, WhatsApp) → role → password → review → save → done
//   The user is saved once, from the review step (with their login), and starts Active.
//   Review: tap a part to change it, then "Back to review". Done: open the user, add another, or close.

type Step = 'name' | 'contact' | 'role' | 'password' | 'review' | 'done';

const PROGRESS: { step: Step; label: string }[] = [
  { step: 'name', label: 'Name' },
  { step: 'contact', label: 'Contact' },
  { step: 'role', label: 'Role' },
  { step: 'password', label: 'Password' },
  { step: 'review', label: 'Review' },
];

const STEP_TITLES: Record<Step, string> = {
  name: 'What is their name?',
  contact: 'How do they sign in and how can we reach them?',
  role: 'What is their role?',
  password: 'Choose a password',
  review: 'Check and save',
  done: 'User added',
};

const NEXT: Partial<Record<Step, Step>> = { name: 'contact', contact: 'role', role: 'password', password: 'review' };

const ROLE_ICONS: Record<UserRole, LucideIcon> = {
  owner: Crown,
  manager: Briefcase,
  operator: WashingMachine,
  driver: Truck,
  developer: Code,
  client: UserRound,
};

interface Values {
  nameFirst: string;
  nameLast: string;
  nameDisplay: NameDisplay;
  email: string;
  phone: string;
  whatsapp: boolean;
  role: UserRole | null;
  password: string;
  confirmPassword: string;
}

const EMPTY: Values = {
  nameFirst: '',
  nameLast: '',
  nameDisplay: 'full',
  email: '',
  phone: '',
  whatsapp: false,
  role: null,
  password: '',
  confirmPassword: '',
};

type Errors = Partial<Record<'nameFirst' | 'email' | 'role' | 'password' | 'confirmPassword', string>>;

export function UserWizard({ onClose }: { onClose: () => void }) {
  const addUser = userHooks.useAddUser();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));
  const shownName = displayNameFrom(values.nameFirst, values.nameLast, values.nameDisplay);
  const hasPhone = Boolean(values.phone.trim());

  const wizard = useWizardSteps<Step>('name', {
    onClose,
    confirmClose: async () =>
      saved || !values.nameFirst.trim()
        ? true
        : confirmDialog({ title: 'Discard this new user?', message: 'Nothing has been saved yet.', confirmLabel: 'Discard', danger: true }),
  });
  const { step } = wizard;
  const fromReview = wizard.cameFrom('review');

  const moveOn = () => {
    setErrors({});
    if (fromReview) wizard.back();
    else if (NEXT[step]) wizard.go(NEXT[step] as Step);
  };

  const check = (): boolean => {
    const next: Errors = {};
    if (step === 'name' && !values.nameFirst.trim()) next.nameFirst = 'Enter a first name';
    if (step === 'contact' && !isValidEmail(values.email.trim())) next.email = 'Enter a valid email address';
    if (step === 'password') {
      if (values.password.length < 6) next.password = 'Use at least 6 characters';
      if (values.confirmPassword !== values.password) next.confirmPassword = "Passwords don't match";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitStep = () => {
    if (check()) moveOn();
  };

  const save = async () => {
    if (!values.role) return;
    let created;
    try {
      created = await addUser.mutateAsync({
        nameFirst: values.nameFirst.trim(),
        nameLast: values.nameLast.trim(),
        nameDisplay: values.nameDisplay,
        email: values.email.trim(),
        phone: values.phone.trim(),
        whatsapp: hasPhone && values.whatsapp, // No number, no WhatsApp
        role: values.role,
        password: values.password,
      });
    } catch {
      return; // The error message is shown automatically (e.g. the email is already used); stay on the review
    }
    toast.success(`${shownName} added. They can now sign in with their email and password.`);
    setSaved({ id: created.id, name: shownName });
    wizard.reset(['done']);
  };

  const addAnother = () => {
    setValues(EMPTY);
    setErrors({});
    setSaved(null);
    wizard.reset(['name']);
  };

  // ---------- The bottom bar ----------

  const previous = wizard.canGoBack ? (
    <WizardButton onClick={wizard.back}>Previous</WizardButton>
  ) : (
    <WizardButton onClick={wizard.close}>Cancel</WizardButton>
  );
  const nextButton = (
    <WizardButton primary submit>
      {fromReview ? 'Back to review' : 'Next'}
    </WizardButton>
  );

  // ---------- The steps ----------

  let content;
  let actions;
  let hint: string | undefined;
  let isForm = false;

  switch (step) {
    case 'name':
      isForm = true;
      content = (
        <div className="space-y-4">
          <FieldRow>
            <Field label="First name" required error={errors.nameFirst}>
              <Input
                value={values.nameFirst}
                onChange={(e) => set('nameFirst', e.target.value)}
                autoComplete="off"
                autoFocus
                aria-invalid={Boolean(errors.nameFirst)}
              />
            </Field>
            <Field label="Last name">
              <Input value={values.nameLast} onChange={(e) => set('nameLast', e.target.value)} autoComplete="off" />
            </Field>
          </FieldRow>
          {values.nameLast.trim() && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-accent-400">Show their name in the app as</p>
              <WizardChoices>
                {NAME_DISPLAY_OPTIONS.map((option) => (
                  <WizardChoice
                    key={option.value}
                    label={displayNameFrom(values.nameFirst, values.nameLast, option.value) || option.label}
                    description={option.label}
                    selected={values.nameDisplay === option.value}
                    onClick={() => set('nameDisplay', option.value)}
                  />
                ))}
              </WizardChoices>
            </div>
          )}
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton}
        </>
      );
      break;

    case 'contact':
      isForm = true;
      hint = 'They sign in with this email. It can’t be changed later.';
      content = (
        <div className="space-y-4">
          <FieldRow>
            <Field label="Email" required error={errors.email}>
              <Input
                type="email"
                inputMode="email"
                value={values.email}
                onChange={(e) => set('email', e.target.value)}
                autoComplete="off"
                autoFocus
                aria-invalid={Boolean(errors.email)}
              />
            </Field>
            <Field label="Phone">
              <Input type="tel" inputMode="tel" value={values.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="off" />
            </Field>
          </FieldRow>
          {hasPhone && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-accent-400">Does this number have WhatsApp?</p>
              <WizardChoices>
                <WizardChoice
                  icon={WhatsApp}
                  label="Yes, it has WhatsApp"
                  description="Their page shows a WhatsApp button"
                  selected={values.whatsapp}
                  onClick={() => set('whatsapp', true)}
                />
                <WizardChoice label="No WhatsApp" description="Calls and texts only" selected={!values.whatsapp} onClick={() => set('whatsapp', false)} />
              </WizardChoices>
            </div>
          )}
        </div>
      );
      actions = (
        <>
          {previous}
          {nextButton}
        </>
      );
      break;

    case 'role':
      hint = 'Tap one to choose it. It decides what they can see and do.';
      content = (
        <WizardChoices columns={3}>
          {ROLE_OPTIONS.map((option) => (
            <WizardChoice
              key={option.value}
              label={option.label}
              icon={ROLE_ICONS[option.value]}
              selected={values.role === option.value}
              onClick={() => {
                set('role', option.value);
                moveOn();
              }}
            />
          ))}
        </WizardChoices>
      );
      actions = (
        <>
          {previous}
          {values.role && (
            <WizardButton primary onClick={moveOn}>
              {fromReview ? 'Back to review' : 'Next'}
            </WizardButton>
          )}
        </>
      );
      break;

    case 'password':
      isForm = true;
      hint = 'At least 6 characters. Give it to them so they can sign in.';
      content = (
        <FieldRow>
          <Field label="Password" required error={errors.password}>
            <Input
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              autoFocus
              aria-invalid={Boolean(errors.password)}
            />
          </Field>
          <Field label="Confirm password" required error={errors.confirmPassword}>
            <Input
              type="password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={(e) => set('confirmPassword', e.target.value)}
              aria-invalid={Boolean(errors.confirmPassword)}
            />
          </Field>
        </FieldRow>
      );
      actions = (
        <>
          {previous}
          {nextButton}
        </>
      );
      break;

    case 'review':
      hint = 'Tap a part to change it. They start as Active.';
      content = (
        <div className="grid gap-2 sm:grid-cols-2">
          <WizardReviewRow label="Name" onEdit={() => wizard.go('name')}>
            {shownName}
            {values.nameLast.trim() && values.nameDisplay === 'first' && <span className="text-muted-300"> ({values.nameFirst.trim()} {values.nameLast.trim()})</span>}
          </WizardReviewRow>
          <WizardReviewRow label="Contact" onEdit={() => wizard.go('contact')}>
            {[values.email.trim(), values.phone.trim() && `${values.phone.trim()}${values.whatsapp ? ' (WhatsApp)' : ''}`].filter(Boolean).join(' · ')}
          </WizardReviewRow>
          <WizardReviewRow label="Role" onEdit={() => wizard.go('role')}>
            {values.role ? roleLabel(values.role) : <WizardEmpty>Not chosen</WizardEmpty>}
          </WizardReviewRow>
          <WizardReviewRow label="Password" onEdit={() => wizard.go('password')}>
            {'•'.repeat(Math.min(values.password.length, 12))}
          </WizardReviewRow>
        </div>
      );
      actions = (
        <>
          {previous}
          <WizardButton primary onClick={save} disabled={addUser.isPending || !values.role}>
            Save user
          </WizardButton>
        </>
      );
      break;

    case 'done':
      content = saved && (
        <div className="space-y-4">
          <WizardDone title={`${saved.name} added`} message="They can now sign in with their email and password." />
          <WizardChoices>
            <WizardChoice icon={Info} label="Open the user" description="See or change their details" onClick={() => wizard.leave(`/users/${saved.id}`)} />
            <WizardChoice icon={Plus} label="Add another user" description="Start the wizard again" onClick={addAnother} />
          </WizardChoices>
        </div>
      );
      actions = <WizardButton onClick={wizard.close}>Close</WizardButton>;
      break;
  }

  const position = PROGRESS.findIndex((entry) => entry.step === step);

  return (
    <WizardScreen
      title="Add user"
      stepTitle={STEP_TITLES[step]}
      progress={position >= 0 ? { index: position, total: PROGRESS.length, label: PROGRESS[position].label } : undefined}
      hint={hint}
      onClose={wizard.close}
      onSubmit={isForm ? submitStep : undefined}
      actions={actions}
      busy={addUser.isPending}
    >
      {content}
    </WizardScreen>
  );
}
