import { collection, deleteDoc, doc, getDocs, orderBy, query, runTransaction, where } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, currentUserStamp, friendlyError } from './firebase/crud';
import type { WorkBreak, Workday } from '../types/workday_interface';
import { addDays, clockStatus, dayKey, describeChanges, workdayId } from '../functions/workday_functions';

// Staff timeclock (Feature Phase 8). One document per staff member per day in `workdays`, id "{staffId}_{day}".
// Clock actions (Start, Break, Back, Stop) run in a transaction, so two taps at once can't trip over each other.
// Changes made by hand (saveDay) are added to the day's edit log.

const WORKDAYS = 'workdays';

export const toWorkday = (id: string, data: Record<string, unknown>) =>
  ({ breaks: [], note: '', edits: [], end: null, ...data, id }) as unknown as Workday;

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

type Action = 'start' | 'break' | 'back' | 'stop' | 'resume';

const ACTION_WORDS: Record<Action, string> = {
  start: 'start the day',
  break: 'start the break',
  back: 'end the break',
  stop: 'finish the day',
  resume: 'carry on the day',
};

// One tap on the Timeclock for a person. `workdayDay` = the day of the shift being changed (today for Start).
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

      if (action === 'start') {
        if (status !== 'off') throw new AppError(`${person.name} has already started today.`, 'already-exists');
        const day: Omit<Workday, 'id'> = {
          staffId: person.id,
          name: person.name,
          day: workdayDay,
          start: now,
          end: null,
          breaks: current?.breaks ?? [],
          note: current?.note ?? '',
          edits: current?.edits ?? [],
          createdBy: current?.createdBy ?? me,
          createdAt: current?.createdAt ?? now,
          ...stamp,
        };
        transaction.set(ref, day);
        return;
      }
      if (!current) throw new AppError(`${person.name} hasn't started today.`, 'failed-precondition');
      let breaks: WorkBreak[] = current.breaks;
      let end: string | null = current.end;
      if (action === 'break') {
        if (status !== 'working') throw new AppError(`${person.name} isn't working right now.`, 'failed-precondition');
        breaks = [...breaks, { start: now, end: null }];
      } else if (action === 'back') {
        if (status !== 'break') throw new AppError(`${person.name} isn't on a break.`, 'failed-precondition');
        breaks = breaks.map((entry) => (entry.end ? entry : { ...entry, end: now }));
      } else if (action === 'stop') {
        if (status === 'finished') throw new AppError(`${person.name} has already finished.`, 'failed-precondition');
        breaks = breaks.map((entry) => (entry.end ? entry : { ...entry, end: now })); // Finishing ends a break
        end = now;
      } else if (action === 'resume') {
        if (status !== 'finished') throw new AppError(`${person.name} hasn't finished.`, 'failed-precondition');
        end = null;
      }
      transaction.update(ref, { breaks, end, ...stamp });
    });
  } catch (error) {
    throw friendlyError(ACTION_WORDS[action], error);
  }
}

export interface DayChanges {
  start: string | null;
  end: string | null;
  breaks: WorkBreak[];
  note: string;
}

// Saves a day changed (or added) by hand, and adds what changed to its edit log
async function saveDay(person: { id: string; name: string }, day: string, changes: DayChanges): Promise<void> {
  const me = await currentUserStamp();
  if (!me) throw new AppError('Sign in to change the hours.', 'permission-denied');
  if (changes.end && !changes.start) throw new AppError('Add a start time before the end time.', 'invalid-argument');
  if (changes.start && changes.end && changes.end <= changes.start) throw new AppError('The end has to be after the start.', 'invalid-argument');
  for (const entry of changes.breaks) {
    if (entry.end && entry.end <= entry.start) throw new AppError('Each break has to end after it starts.', 'invalid-argument');
    if (changes.start && entry.start < changes.start) throw new AppError('Breaks have to be after the start.', 'invalid-argument');
    if (changes.end && (entry.end ?? entry.start) > changes.end) throw new AppError('Breaks have to be before the end.', 'invalid-argument');
  }
  if (changes.breaks.filter((entry) => !entry.end).length > (changes.end ? 0 : 1)) {
    throw new AppError('Give each break an end time (only a break still going on today can be left open).', 'invalid-argument');
  }
  const now = new Date().toISOString();
  const ref = doc(db, WORKDAYS, workdayId(person.id, day));
  const breaks = [...changes.breaks].sort((a, b) => a.start.localeCompare(b.start));
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      const current = snap.exists() ? toWorkday(snap.id, snap.data()) : undefined;
      const after = { ...changes, breaks, note: changes.note.trim() };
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
