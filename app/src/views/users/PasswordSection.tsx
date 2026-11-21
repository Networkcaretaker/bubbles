import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { CardSection, DetailRow, Panel } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Field, FormActions, Input } from '../../components/ui/Form';
import { MIN_PASSWORD_LENGTH, authService } from '../../services/auth_service';
import { userService } from '../../services/user_service';
import { toast } from '../../stores/toastStore';
import type { AppUser } from '../../types/user_interface';

type Errors = Partial<Record<'current' | 'next' | 'confirm' | 'form', string>>;

const empty = { current: '', next: '', confirm: '' };

interface PasswordSectionProps {
  user: AppUser;
  // Your own page: current password, then the new one twice (done in the app).
  // Someone else's (for people who can edit users): just the new one twice, set by a Cloud Function.
  isMe: boolean;
}

export default function PasswordSection({ user, isMe }: PasswordSectionProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof typeof empty) => (event: ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const close = () => {
    setOpen(false);
    setValues(empty);
    setErrors({});
    setShow(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (isMe && !values.current) found.current = 'Enter your current password';
    if (values.next.length < MIN_PASSWORD_LENGTH) found.next = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    else if (isMe && values.next === values.current) found.next = 'Choose a password different from the current one';
    if (values.confirm !== values.next) found.confirm = "Passwords don't match";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      if (isMe) await authService.changePassword(values.current, values.next);
      else await userService.setPassword(user.id, values.next);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The password couldn't be changed.";
      setErrors(isMe && message.includes('current password') ? { current: message } : { form: message });
      return;
    } finally {
      setSaving(false);
    }
    toast.success(
      isMe
        ? 'Your password has been changed. Use the new one next time you sign in.'
        : `${user.name}'s password has been changed and they've been signed out. Let them know the new one.`,
    );
    close();
  };

  const type = show ? 'text' : 'password';

  return (
    <Panel>
      <CardSection title="Password">
        {!open ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DetailRow icon={KeyRound}>
              {isMe ? 'Used to sign in with your email' : `Set a new password if ${user.name} has forgotten theirs`}
            </DetailRow>
            <Button variant="secondary" icon={KeyRound} onClick={() => setOpen(true)}>
              {isMe ? 'Change password' : 'Set new password'}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            {/* Hidden username so password managers know which login this is */}
            <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
            {isMe ? (
              <Field label="Current password" required error={errors.current}>
                <Input
                  type={type}
                  autoComplete="current-password"
                  value={values.current}
                  onChange={set('current')}
                  aria-invalid={Boolean(errors.current)}
                  autoFocus
                />
              </Field>
            ) : (
              <p className="text-xs text-accent-200">
                {user.name} will be signed out on every device and will need the new password to sign in again.
              </p>
            )}
            <Field label="New password" required error={errors.next} hint={`At least ${MIN_PASSWORD_LENGTH} characters`}>
              <Input
                type={type}
                autoComplete="new-password"
                value={values.next}
                onChange={set('next')}
                aria-invalid={Boolean(errors.next)}
                autoFocus={!isMe}
              />
            </Field>
            <Field label="New password again" required error={errors.confirm}>
              <Input
                type={type}
                autoComplete="new-password"
                value={values.confirm}
                onChange={set('confirm')}
                aria-invalid={Boolean(errors.confirm)}
              />
            </Field>
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="flex items-center gap-1 text-xs font-medium text-accent-400 hover:text-accent-200"
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {show ? 'Hide passwords' : 'Show passwords'}
            </button>
            {errors.form && <p className="text-xs text-danger-300">{errors.form}</p>}
            <FormActions
              onCancel={close}
              submitLabel={isMe ? 'Change password' : 'Set new password'}
              submitting={saving}
            />
          </form>
        )}
      </CardSection>
    </Panel>
  );
}
