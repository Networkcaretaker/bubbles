import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, CircleAlert, Droplets, Hash, Minus, MoreHorizontal, Plus, ShieldAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { Input } from '../../../components/ui/Form';
import { itemHooks } from '../../../hooks/catalogHooks';
import { useNotes } from '../../../hooks/useNotes';
import { batchCode, batchLabel, itemLineLabel } from '../../../functions/batch_functions';
import { workOrderNumber } from '../../../functions/work_order_functions';
import { plural } from '../../../functions/shared_functions';
import type { Batch } from '../../../types/batch_interface';
import type { WorkOrder } from '../../../types/work_order_interface';

type Issue = 'stained' | 'damaged' | 'wrong-count' | 'other';
type Step = 'issue' | 'count' | 'reason' | 'items' | 'check';

const ISSUES: { value: Issue; title: string; subtitle: string; icon: LucideIcon }[] = [
  { value: 'stained', title: 'Stained item', subtitle: 'A stain found on an item', icon: Droplets },
  { value: 'damaged', title: 'Damaged item', subtitle: 'Torn, holed, faded…', icon: ShieldAlert },
  { value: 'wrong-count', title: 'Wrong count', subtitle: 'Items missing, or too many', icon: Hash },
  { value: 'other', title: 'Other', subtitle: 'Something else: say what', icon: MoreHorizontal },
];

const ISSUE_TITLE: Record<Issue, string> = { stained: 'Stained item', damaged: 'Damaged item', 'wrong-count': 'Wrong count', other: 'Other' };

// Report an issue with a batch (James, 2026-12-09), from the Washing, Drying, Ironing, Packing and Outsourcing batch pages, as
// steps: 1 what (Stained item, Damaged item, Wrong count, Other) → for Wrong count, missing or too many; for Other, the
// reason → 2 which items, how many of each (none is fine) → 3 check, with an optional comment. For now it's only saved
// as a note on the batch, e.g. "Issue reported in Washing: Stained item · 2 × King Duvet Cover · by Maria". Back on
// the first step calls onCancel; onDone after it's saved.
// For a whole work order (Inspection step 3, James 2026-12-11): give order and its batches instead of batch. The items
// are every batch's lines, each with its batch ("King Duvet Cover · B2"), and the note goes on the work order.
export function IssueSteps({ batch, order, batches = [], section, reportedBy, onDone, onCancel }: {
  batch?: Batch;
  order?: WorkOrder; // Instead of batch: the issue is noted on the work order
  batches?: Batch[]; // The order's batches, for its items
  section: string; // Where it was reported, e.g. "Washing"
  reportedBy: string; // The staff member's name
  onDone: () => void;
  onCancel: () => void;
}) {
  const { data: items = [] } = itemHooks.useList();
  const { add } = useNotes(batch ? 'batches' : 'work-orders', batch?.id ?? order?.id ?? '');
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  // The items to choose from: the batch's lines, or every line of the order's batches (not rejoined ones: their
  // items are back in the main batch), with the batch's code
  const lines = (
    batch
      ? (batch.itemLines ?? []).map((line) => ({ id: line.id, label: itemLineLabel(line, itemById), quantity: line.quantity }))
      : batches
          .filter((entry) => entry.status !== 'rejoined')
          .flatMap((entry) =>
            (entry.itemLines ?? []).map((line) => ({ id: `${entry.id}:${line.id}`, label: `${itemLineLabel(line, itemById)} · ${batchCode(entry)}`, quantity: line.quantity })),
          )
  ).filter((line) => line.quantity > 0);

  const [step, setStep] = useState<Step>('issue');
  const [issue, setIssue] = useState<Issue | null>(null);
  const [tooMany, setTooMany] = useState(false); // Wrong count: too many (else missing)
  const [reason, setReason] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [comment, setComment] = useState('');

  const name = batch ? batchLabel(batch) : order ? workOrderNumber(order) : '';
  const chosen = lines.filter((line) => (counts[line.id] ?? 0) > 0);
  const total = chosen.reduce((sum, line) => sum + (counts[line.id] ?? 0), 0);
  const issueText = issue === 'other' ? `Other: ${reason.trim()}` : issue === 'wrong-count' ? `Wrong count (${tooMany ? 'too many' : 'missing'})` : issue ? ISSUE_TITLE[issue] : '';
  const itemsText = chosen.map((line) => `${counts[line.id]} × ${line.label}`).join(', ');

  // "Issue reported in Washing: Stained item · 2 × King Duvet Cover, 1 × Pillow Cover · “Wine on the corner” · by Maria"
  const noteText = [`Issue reported in ${section}: ${issueText}`, itemsText, comment.trim() && `“${comment.trim()}”`, `by ${reportedBy}`].filter(Boolean).join(' · ');

  // The steps for this issue, for "2 of 4" (no Items step when there are no items yet, e.g. before any batches)
  const steps: Step[] = ['issue', ...(issue === 'wrong-count' ? (['count'] as Step[]) : issue === 'other' ? (['reason'] as Step[]) : []), ...(lines.length ? (['items'] as Step[]) : []), 'check'];
  const position = steps.indexOf(step);
  const back = () => (position <= 0 ? onCancel() : setStep(steps[position - 1]));
  const STEP_NAMES: Record<Step, string> = { issue: 'Issue', count: 'Missing or too many', reason: 'Reason', items: 'Items', check: 'Check' };

  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Report an issue"
      icon={CircleAlert}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${name} · ${position + 1} of ${steps.length} · ${STEP_NAMES[step]}`}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  const save = async () => {
    try {
      await add.mutateAsync(noteText);
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    onDone();
  };

  if (step === 'issue') {
    return page(
      `What’s wrong with ${name}?`,
      <TouchGrid>
        {ISSUES.map((option) => (
          <TouchCard
            key={option.value}
            title={option.title}
            subtitle={option.subtitle}
            icon={option.icon}
            badge={issue === option.value ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
            onClick={() => {
              setIssue(option.value);
              setStep(option.value === 'wrong-count' ? 'count' : option.value === 'other' ? 'reason' : 'items');
            }}
          />
        ))}
      </TouchGrid>,
    );
  }

  if (step === 'count') {
    return page(
      'Missing or too many?',
      <TouchGrid>
        <TouchCard title="Missing items" subtitle="Fewer than counted" icon={Minus} onClick={() => { setTooMany(false); setStep('items'); }} />
        <TouchCard title="Too many items" subtitle="More than counted" icon={Plus} onClick={() => { setTooMany(true); setStep('items'); }} />
      </TouchGrid>,
    );
  }

  if (step === 'reason') {
    return page(
      'What’s the issue?',
      <>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong colour mixed in" autoComplete="off" autoFocus className="py-3 text-base" />
        <TouchButton icon={ArrowRight} wide disabled={!reason.trim()} onClick={() => setStep('items')}>
          Next
        </TouchButton>
      </>,
    );
  }

  if (step === 'items') {
    return page(
      `${issueText}: which items?`,
      <>
        <p className="text-sm text-accent-300">How many of each item has the issue. Leave them all at 0 if it isn’t about particular items.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lines.map((line) => (
            <TouchCounter
              key={line.id}
              label={line.label}
              hint={issue === 'wrong-count' && tooMany ? `${line.quantity} counted` : `of ${line.quantity}`}
              max={issue === 'wrong-count' && tooMany ? 99 : line.quantity}
              value={counts[line.id] ?? 0}
              onChange={(value) => setCounts({ ...counts, [line.id]: value })}
            />
          ))}
        </div>
        <TouchButton icon={ArrowRight} wide onClick={() => setStep('check')}>
          {total ? `Next: ${plural(total, 'item')}` : 'Next'}
        </TouchButton>
      </>,
    );
  }

  return page(
    `Check: ${issueText}`,
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {chosen.length ? (
          chosen.map((line) => (
            <p key={line.id} className="text-base text-accent-50">
              {counts[line.id]} × {line.label}
            </p>
          ))
        ) : (
          <p className="text-base text-accent-300">No particular items</p>
        )}
        <p className="pt-1 text-sm text-accent-300">{`Saved as a note on ${name}, with you (${reportedBy}) as who reported it.`}</p>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-accent-300">Comment (optional)</p>
        <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Wine stain on the corner" autoComplete="off" className="py-3 text-base" />
      </div>
      <TouchButton icon={CircleAlert} wide disabled={add.isPending} onClick={save}>
        {add.isPending ? 'Saving…' : 'Report the issue'}
      </TouchButton>
    </>,
  );
}
