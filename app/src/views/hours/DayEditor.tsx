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
import type { WorkBreak, WorkShift, Workday } from '../../types/workday_interface';

interface BreakTimes {
  start: string;
  end: string;
}

interface ShiftTimes {
  start: string;
  end: string;
  breaks: BreakTimes[];
}

const EMPTY_SHIFT: ShiftTimes = { start: '', end: '', breaks: [] };

// Edit one day by hand (or add a missed one): its shifts (start, end, breaks; James 2026-12-06: Add a shift) and a
// note. Times are typed as hh:mm on the day; a time earlier than the one before it (an end before its start, a second
// shift after midnight) is taken as the next day. Every change goes in the day's edit log.
export function DayEditor({ person, day, workday, manager, onDone }: {
  person: NamedStaff;
  day: string;
  workday: Workday | undefined;
  manager: boolean;
  onDone: () => void;
}) {
  const save = workdayHooks.useSaveDay();
  const remove = workdayHooks.useRemoveDay();
  const [shifts, setShifts] = useState<ShiftTimes[]>(() =>
    workday?.shifts.length
      ? workday.shifts.map((shift) => ({
          start: clockTime(shift.start),
          end: clockTime(shift.end),
          breaks: shift.breaks.map((entry) => ({ start: clockTime(entry.start), end: clockTime(entry.end) })),
        }))
      : [EMPTY_SHIFT],
  );
  const [note, setNote] = useState(workday?.note ?? '');
  const [error, setError] = useState<string>();

  const setShift = (index: number, changes: Partial<ShiftTimes>) =>
    setShifts((current) => current.map((shift, i) => (i === index ? { ...shift, ...changes } : shift)));
  const setBreak = (shiftIndex: number, index: number, changes: Partial<BreakTimes>) =>
    setShift(shiftIndex, { breaks: shifts[shiftIndex].breaks.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)) });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const shiftTimes: WorkShift[] = [];
    let after: string | null = null; // Each time is after the one before it (past midnight → the next day)
    for (const [index, shift] of shifts.entries()) {
      if (!shift.start && !shift.end && !shift.breaks.length) continue; // An empty shift: ignored
      const label = shifts.length > 1 ? `Shift ${index + 1}: ` : '';
      const startIso: string | null = shift.start ? timeOnDay(day, shift.start, after) : null;
      if (!startIso) return setError(`${label}add a start time`);
      const endIso: string | null = shift.end ? timeOnDay(day, shift.end, startIso) : null;
      const breakTimes: WorkBreak[] = [];
      for (const entry of shift.breaks) {
        if (!entry.start && !entry.end) continue; // An empty row: ignored
        const breakStart = timeOnDay(day, entry.start, startIso);
        if (!breakStart) return setError(`${label}each break needs a start time`);
        breakTimes.push({ start: breakStart, end: entry.end ? timeOnDay(day, entry.end, breakStart) : null });
      }
      shiftTimes.push({ start: startIso, end: endIso, breaks: breakTimes });
      after = endIso ?? startIso;
    }
    if (!shiftTimes.length) return setError('Add a start time');
    setError(undefined);
    try {
      await save.mutateAsync({ person: { id: person.id, name: person.name }, day, changes: { shifts: shiftTimes, note } });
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

      {shifts.map((shift, shiftIndex) => (
        <div key={shiftIndex} className="space-y-3 rounded-lg border border-accent-500/60 p-3">
          {shifts.length > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-white">Shift {shiftIndex + 1}</p>
              <IconButton icon={Trash2} label="Remove the shift" onClick={() => setShifts((current) => current.filter((_, i) => i !== shiftIndex))} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start" required>
              <Input type="time" value={shift.start} onChange={(e) => setShift(shiftIndex, { start: e.target.value })} />
            </Field>
            <Field label="End" hint={shiftIndex === shifts.length - 1 ? 'Empty: still working' : undefined}>
              <Input type="time" value={shift.end} onChange={(e) => setShift(shiftIndex, { end: e.target.value })} />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-accent-400">Breaks</p>
            {shift.breaks.map((entry, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input type="time" aria-label={`Break ${index + 1} start`} value={entry.start} onChange={(e) => setBreak(shiftIndex, index, { start: e.target.value })} />
                <span className="text-accent-300">–</span>
                <Input type="time" aria-label={`Break ${index + 1} end`} value={entry.end} onChange={(e) => setBreak(shiftIndex, index, { end: e.target.value })} />
                <IconButton
                  icon={Trash2}
                  label="Remove the break"
                  onClick={() => setShift(shiftIndex, { breaks: shift.breaks.filter((_, i) => i !== index) })}
                />
              </div>
            ))}
            <Button variant="secondary" icon={Plus} className="py-1" onClick={() => setShift(shiftIndex, { breaks: [...shift.breaks, { start: '', end: '' }] })}>
              Add a break
            </Button>
          </div>
        </div>
      ))}
      <Button variant="secondary" icon={Plus} className="py-1" onClick={() => setShifts((current) => [...current, EMPTY_SHIFT])}>
        Add a shift
      </Button>
      {error && <p className="text-sm text-danger-400">{error}</p>}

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
