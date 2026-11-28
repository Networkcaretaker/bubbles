import type { ComponentType, FormEvent, ReactNode } from 'react';
import { ChevronRight, CircleCheck, X } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/States';

// ---------- The screen ----------

interface WizardScreenProps {
  title: string; // The wizard, e.g. "Add client"
  stepTitle: string; // The question this step asks, e.g. "What kind of client?"
  progress?: { index: number; total: number; label: string }; // "2 of 6 · Name"; leave out on the done step
  hint?: ReactNode; // A line under the step title
  onClose: () => void;
  onSubmit?: () => void; // Set when the step is a form: Enter (or the phone's Go key) runs it, like the main button
  actions: ReactNode; // The bottom bar's buttons, left to right (Previous first, the main button last)
  busy?: boolean;
  error?: string | null;
  children: ReactNode;
}

// A wizard: full screen on every device (built for phones first; on a computer the content stays a readable width).
// The header has the close button, the bar under it shows progress, and the buttons stay fixed at the bottom.
// Steps and history: hooks/useWizardSteps. Buttons in the bottom bar: WizardButton.
export function WizardScreen({ title, stepTitle, progress, hint, onClose, onSubmit, actions, busy = false, error, children }: WizardScreenProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSubmit?.();
  };

  const body = (
    <>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
          <div className="space-y-1">
            {progress && (
              <p className="text-xs font-medium uppercase tracking-wider text-accent-300/80">
                {progress.index + 1} of {progress.total} · {progress.label}
              </p>
            )}
            <h2 className="text-xl font-bold text-white">{stepTitle}</h2>
            {hint && <p className="text-sm text-muted-300">{hint}</p>}
          </div>
          {children}
          {error && <p className="rounded-md bg-danger-500/20 p-3 text-sm text-danger-300">{error}</p>}
        </div>
      </div>
      <div className="shrink-0 border-t border-accent-500/40 bg-brand-900/90 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-3xl gap-2 [&>*]:flex-1">{actions}</div>
      </div>
    </>
  );

  return (
    // Above the app's header and menus; toasts and confirm dialogs (z-50) still show on top
    <div className="fixed inset-0 z-40 flex flex-col bg-brand-950" role="dialog" aria-modal="true" aria-label={title}>
      <header className="flex shrink-0 items-center gap-2 bg-brand-700/40 px-3 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2">
          <IconButton icon={X} label={`Close ${title.toLowerCase()}`} onClick={onClose} />
          <h1 className="truncate text-xl font-bold text-accent-400">{title}</h1>
          {busy && <Spinner className="ml-auto h-5 w-5" />}
        </div>
      </header>
      {progress && (
        <div className="flex shrink-0 gap-1 bg-brand-900/60 px-3 py-2" aria-hidden="true">
          {Array.from({ length: progress.total }, (_, index) => (
            <span key={index} className={`h-1.5 flex-1 rounded-full ${index <= progress.index ? 'bg-accent-400' : 'bg-accent-800'}`} />
          ))}
        </div>
      )}
      {onSubmit ? (
        <form id="wizard-step" onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          {body}
        </form>
      ) : (
        body
      )}
    </div>
  );
}

// ---------- Bottom bar buttons ----------

interface WizardButtonProps {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean; // The main action (Next, Save): bright, and on the right
  submit?: boolean; // Runs the step's form (WizardScreen onSubmit)
  disabled?: boolean;
}

// Big enough to tap easily; the bar shares its width between them
export function WizardButton({ children, onClick, primary = false, submit = false, disabled = false }: WizardButtonProps) {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-12 items-center justify-center gap-2 rounded-md border px-4 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        primary
          ? 'border-accent-500 bg-gradient-to-t from-accent-700 to-accent-500 text-accent-50 hover:border-accent-300 hover:from-accent-600 hover:to-accent-400'
          : 'border-accent-500 bg-gradient-to-t from-brand-700/60 to-brand-800/60 text-accent-400 hover:border-accent-300 hover:text-accent-300'
      }`}
    >
      {children}
    </button>
  );
}

// ---------- Big choice buttons ----------

// The choices of a step: one column on a phone, more on a bigger screen
export function WizardChoices({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  return <div className={`grid gap-2 sm:grid-cols-2 ${columns === 3 ? 'lg:grid-cols-3' : ''}`}>{children}</div>;
}

interface WizardChoiceProps {
  label: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>; // A Lucide icon, or another (e.g. WhatsApp)
  emoji?: string; // Instead of an icon, e.g. a client type's 🏠
  selected?: boolean;
  onClick: () => void;
}

// One answer as a big button: tapping it chooses it (and usually moves on)
export function WizardChoice({ label, description, icon: Icon, emoji, selected = false, onClick }: WizardChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
        selected
          ? 'border-accent-300 bg-accent-600/40 text-white'
          : 'border-accent-500/60 bg-brand-900/60 text-accent-50 hover:border-accent-300 hover:bg-accent-700/30'
      }`}
    >
      {(Icon || emoji) && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-600 text-2xl text-accent-50">
          {Icon ? <Icon className="h-5 w-5" /> : emoji}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-muted-300">{description}</span>}
      </span>
      {selected && <CircleCheck className="h-5 w-5 shrink-0 text-accent-300" />}
    </button>
  );
}

// ---------- Review ----------

// A part of the review: its answers, and tapping it goes back to change them
export function WizardReviewRow({ label, children, onEdit }: { label: string; children: ReactNode; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-center gap-3 rounded-xl border border-accent-500/60 bg-brand-900/60 p-3 text-left transition-colors hover:border-accent-300 hover:bg-accent-700/30"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-accent-400">{label}</span>
        <span className="block break-words text-accent-50">{children}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-accent-400" />
    </button>
  );
}

// "Not added" in a review row, for a skipped part
export function WizardEmpty({ children = 'Not added' }: { children?: ReactNode }) {
  return <span className="text-muted-300">{children}</span>;
}

// ---------- Done ----------

export function WizardDone({ title, message }: { title: string; message?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <CircleCheck className="h-14 w-14 text-success-400" />
      <p className="text-lg font-bold text-white">{title}</p>
      {message && <p className="text-sm text-muted-300">{message}</p>}
    </div>
  );
}
