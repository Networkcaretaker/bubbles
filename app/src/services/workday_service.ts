import { collection, deleteDoc, doc, getDocs, orderBy, query, runTransaction, where } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, currentUserStamp, friendlyError } from './firebase/crud';
import type { WorkShift, Workday } from '../types/workday_interface';
import { addDays, clockStatus, dayKey, describeChanges, openShift, workdayId } from '../functions/workday_functions';

// Staff timeclock (Feature Phase 8). One document per staff member per day in `workdays`, id "{staffId}_{day}".
// A day holds its shifts (Start … Stop, then Start again for another). Clock actions (Start, Break, Back, Stop) run in a transaction, so two taps at once can't trip over each other.
// Changes made by hand (saveDay) are added to the day's edit log.

const WORKDAYS = 'workdays';

export const toWorkday = (id: string, data: Record<string, unknown>) =>
  ({ shifts: [], note: '', edits: [], ...data, id }) as unknown as Workday;

// Days from `from` to `to` (inclusive), everyone's. Ranges on one field need no extra index; filter by staff member after.
export function daysQuery(from: string, to: string) {
  return query(collection(db, WORKDAYS), where('day', '>=', from), where('day', '<=', to), orderBy('day'));
}
// Yesterday and today: the Timeclock (yesterday for a shift still running past midnight)
export const timeclockQuery = () => daysQuery(addDays(dayKey(), -1), dayKey());

async function getDays(from: string, to: string): Promise<Workday[]> {
  try {
    return (await getDocs(daysQuery(from, to))).docs.map((snap) => toWorkday(snap.id, snap.data()));
  } catch (error) {
    throw friendlyError('load the hours', error);
  }
}

type Action = 'start' | 'break' | 'back' | 'stop';

const ACTION_WORDS: Record<Action, string> = {
  start: 'start the shift',
  break: 'start the break',
  back: 'end the break',
  stop: 'finish the shift',
};

// One tap on the Timeclock for a person. `workdayDay` = the day being changed (today for Start). Start begins the
// day's first shift, or after Stop a new one (James, 2026-12-06), so the time between shifts isn't counted.
async function clock(person: { id: string; name: string }, action: Action, workdayDay = dayKey()): Promise<void> {
  const me = await currentUserStamp();
  if (!me) throw new AppError('Sign in to use the timeclock.', 'permission-denied');
  const now = new Date().toISOString();
  const ref = doc(db, WORKDAYS, workdayId(person.id, workdayDay));
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      const current = snap.exists() ? toWorkday(snap.id, snap.data()) : undefined;
      const status = clockStatus(current);
      const stamp = { updatedBy: me, updatedAt: now };
      const newShift: WorkShift = { start: now, end: null, breaks: [] };

      if (action === 'start') {
        if (status === 'working' || status === 'break') throw new AppError(`${person.name} is already working.`, 'already-exists');
        if (current) {
          transaction.update(ref, { shifts: [...current.shifts, newShift], ...stamp });
          return;
        }
        const day: Omit<Workday, 'id'> = {
          staffId: person.id,
          name: person.name,
          day: workdayDay,
          shifts: [newShift],
          note: '',
          edits: [],
          createdBy: me,
          createdAt: now,
          ...stamp,
        };
        transaction.set(ref, day);
        return;
      }
      const open = openShift(current);
      if (!current || !open) throw new AppError(`${person.name} isn't working right now.`, 'failed-precondition');
      let shift: WorkShift = open;
      if (action === 'break') {
        if (status !== 'working') throw new AppError(`${person.name} is already on a break.`, 'failed-precondition');
        shift = { ...open, breaks: [...open.breaks, { start: now, end: null }] };
      } else if (action === 'back') {
        if (status !== 'break') throw new AppError(`${person.name} isn't on a break.`, 'failed-precondition');
        shift = { ...open, breaks: open.breaks.map((entry) => (entry.end ? entry : { ...entry, end: now })) };
      } else if (action === 'stop') {
        // Finishing ends a break too
        shift = { ...open, end: now, breaks: open.breaks.map((entry) => (entry.end ? entry : { ...entry, end: now })) };
      }
      transaction.update(ref, { shifts: [...current.shifts.slice(0, -1), shift], ...stamp });
    });
  } catch (error) {
    throw friendlyError(ACTION_WORDS[action], error);
  }
}

export interface DayChanges {
  shifts: WorkShift[];
  note: string;
}

// The shifts of a day typed by hand: each starts before it ends, in order without overlapping, breaks inside their
// shift. Only the last shift can still be going on, and only its last break.
function checkShifts(shifts: WorkShift[]) {
  if (!shifts.length) throw new AppError('Add at least one shift.', 'invalid-argument');
  shifts.forEach((shift, index) => {
    const last = index === shifts.length - 1;
    if (shift.end && shift.end <= shift.start) throw new AppError('Each shift has to end after it starts.', 'invalid-argument');
    if (!shift.end && !last) throw new AppError('Give each shift an end time (only the last one can still be going on).', 'invalid-argument');
    const previous = shifts[index - 1];
    if (previous?.end && shift.start < previous.end) throw new AppError('Shifts can’t overlap: each starts after the one before ends.', 'invalid-argument');
    for (const entry of shift.breaks) {
      if (entry.end && entry.end <= entry.start) throw new AppError('Each break has to end after it starts.', 'invalid-argument');
      if (entry.start < shift.start) throw new AppError('Breaks have to be after their shift starts.', 'invalid-argument');
      if (shift.end && (entry.end ?? entry.start) > shift.end) throw new AppError('Breaks have to be before their shift ends.', 'invalid-argument');
    }
    if (shift.breaks.filter((entry) => !entry.end).length > (shift.end ? 0 : 1)) {
      throw new AppError('Give each break an end time (only a break still going on today can be left open).', 'invalid-argument');
    }
  });
}

// Saves a day changed (or added) by hand, and adds what changed to its edit log
async function saveDay(person: { id: string; name: string }, day: string, changes: DayChanges): Promise<void> {
  const me = await currentUserStamp();
  if (!me) throw new AppError('Sign in to change the hours.', 'permission-denied');
  const shifts = [...changes.shifts]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((shift) => ({ ...shift, breaks: [...shift.breaks].sort((a, b) => a.start.localeCompare(b.start)) }));
  checkShifts(shifts);
  const now = new Date().toISOString();
  const ref = doc(db, WORKDAYS, workdayId(person.id, day));
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      const current = snap.exists() ? toWorkday(snap.id, snap.data()) : undefined;
      const after = { shifts, note: changes.note.trim() };
      const texts = describeChanges(current, after);
      if (!texts.length) return; // Nothing changed
      const edits = [...(current?.edits ?? []), ...texts.map((text) => ({ at: now, by: me, text }))];
      const day_: Omit<Workday, 'id'> = {
        staffId: person.id,
        name: current?.name ?? person.name,
        day,
        ...after,
        edits,
        createdBy: current?.createdBy ?? me,
        createdAt: current?.createdAt ?? now,
        updatedBy: me,
        updatedAt: now,
      };
      transaction.set(ref, day_);
    });
  } catch (error) {
    throw friendlyError('save the day', error);
  }
}

// Removes a day entirely (managers; the rules check too)
async function removeDay(workday: Workday): Promise<void> {
  try {
    await deleteDoc(doc(db, WORKDAYS, workday.id));
  } catch (error) {
    throw friendlyError('delete the day', error);
  }
}

export const workdayService = { getDays, clock, saveDay, removeDay };
