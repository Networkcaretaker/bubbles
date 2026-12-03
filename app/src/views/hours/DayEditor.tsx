import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Field, FormActions, Input, Textarea } from '../../components/ui/Form';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { workdayHooks } from '../../hooks/workdayHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { clockTime, timeOnDay } from '../../functions/workday_functions';
import { formatDate, formatDay } from '../../functions/shared_functions';
import type { NamedStaff } from '../../types/staff_interface';
import type { WorkBreak, Workday } from '../../types/workday_interface';

interface BreakTimes {
  start: string;
  end: string;
}

// Edit one day by hand (or add a missed one): start, end, breaks and a note. Times are typed as hh:mm on the day;
// an end earlier than the start is taken as the next day (past midnight). Every change goes in the day's edit log.
export function DayEditor({ person, day, workday, manager, onDone }: {
  person: NamedStaff;
  day: string;
  workday: Workday | undefined;
  manager: boolean;
  onDone: () => void;
}) {
  const save = workdayHooks.useSaveDay();
  const remove = workdayHooks.useRemoveDay();
  const [start, setStart] = useState(clockTime(workday?.start));
  const [end, setEnd] = useState(clockTime(workday?.end));
  const [breaks, setBreaks] = useState<BreakTimes[]>(() => (workday?.breaks ?? []).map((entry) => ({ start: clockTime(entry.start), end: clockTime(entry.end) })));
  const [note, setNote] = useState(workday?.note ?? '');
  const [error, setError] = useState<string>();

  const setBreak = (index: number, changes: Partial<BreakTimes>) =>
    setBreaks((current) => current.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const startIso = start ? timeOnDay(day, start) : null;
    if (!startIso) return setError('Add a start time');
    const endIso = end ? timeOnDay(day, end, startIso) : null;
    const breakTimes: WorkBreak[] = [];
    for (const entry of breaks) {
      if (!entry.start && !entry.end) continue; // An empty row: ignored
      const breakStart = timeOnDay(day, entry.start, startIso);
      if (!breakStart) return setError('Each break needs a start time');
      breakTimes.push({ start: breakStart, end: entry.end ? timeOnDay(day, entry.end, breakStart) : null });
    }
    setError(undefined);
    try {
      await save.mutateAsync({ person: { id: person.id, name: person.name }, day, changes: { start: startIso, end: endIso, breaks: breakTimes, note } });
    } catch {
      return; // The error message is shown automatically; keep what was typed
    }
    toast.success('Day saved');
    onDone();
  };

  const handleDelete = async () => {
    if (!workday) return;
    const confirmed = await confirmDialog({
      title: `Delete ${person.name}'s day, ${formatDay(day)}?`,
      message: 'The times and their edit history are removed. This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(workday);
    } catch {
      return;
    }
    toast.success('Day deleted');
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-xl border border-accent-300 bg-brand-900/90 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium text-white">
          {new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          {!workday && <span className="text-sm font-normal text-accent-300"> · new day</span>}
        </p>
        <IconButton icon={X} label="Close" onClick={onDone} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Start" required error={error}>
          <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End" hint="Empty: still working">
          <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Breaks</p>
        {breaks.map((entry, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input type="time" aria-label={`Break ${index + 1} start`} value={entry.start} onChange={(e) => setBreak(index, { start: e.target.value })} />
            <span className="text-accent-300">–</span>
            <Input type="time" aria-label={`Break ${index + 1} end`} value={entry.end} onChange={(e) => setBreak(index, { end: e.target.value })} />
            <IconButton icon={Trash2} label="Remove the break" onClick={() => setBreaks((current) => current.filter((_, i) => i !== index))} />
          </div>
        ))}
        <Button variant="secondary" icon={Plus} className="py-1" onClick={() => setBreaks((current) => [...current, { start: '', end: '' }])}>
          Add a break
        </Button>
      </div>

      <Field label="Note" hint="Optional, e.g. why the times were changed">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {workday && workday.edits.length > 0 && (
        <div className="space-y-1 rounded-lg bg-brand-800/60 p-2">
          <p className="text-xs font-medium text-accent-400">Changes made by hand</p>
          {[...workday.edits].reverse().map((edit, index) => (
            <p key={index} className="text-xs text-accent-100">
              <span className="text-muted-300">{formatDate(edit.at)} · {edit.by.name}:</span> {edit.text}
            </p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {manager && workday ? (
          <Button variant="danger" icon={Trash2} onClick={handleDelete} loading={remove.isPending}>
            Delete day
          </Button>
        ) : (
          <span />
        )}
        <FormActions onCancel={onDone} submitting={save.isPending} />
      </div>
    </form>
  );
}
