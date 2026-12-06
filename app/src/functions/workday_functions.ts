import type { BadgeTone } from '../components/ui/Badge';
import type { AppUser } from '../types/user_interface';
import type { StaffMember } from '../types/staff_interface';
import type { ClockStatus, WorkBreak, WorkShift, Workday } from '../types/workday_interface';
import { canManageStaff } from './staff_functions';

// Managers and owners edit anyone's times; everyone else only their own (the staff member linked to their login).
// Also in firestore.rules (workdays).
export const canManageHours = canManageStaff;
export const canEditDay = (user: Pick<AppUser, 'id' | 'role'> | null | undefined, staff: Pick<StaffMember, 'userId'>) =>
  Boolean(user && (staff.userId === user.id || canManageHours(user)));

// A day in local time, "2026-12-03"
export const dayKey = (date: Date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const workdayId = (staffId: string, day: string) => `${staffId}_${day}`;

export const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};

// The shift going on now (the last one, still open), if any
export const openShift = (workday: Pick<Workday, 'shifts'> | undefined): WorkShift | undefined => {
  const last = workday?.shifts.at(-1);
  return last && !last.end ? last : undefined;
};

export function clockStatus(workday: Workday | undefined): ClockStatus {
  if (!workday?.shifts.length) return 'off';
  const open = openShift(workday);
  if (!open) return 'finished';
  return open.breaks.some((entry) => !entry.end) ? 'break' : 'working';
}

const ms = (iso: string) => new Date(iso).getTime();

// A shift's minutes on breaks (an open break counts up to now, or to the end of the shift)
function shiftBreakMinutes(shift: WorkShift, now: Date): number {
  const until = shift.end ? ms(shift.end) : now.getTime();
  return shift.breaks.reduce((total, entry) => {
    const end = entry.end ? ms(entry.end) : until;
    return total + Math.max(0, end - ms(entry.start)) / 60_000;
  }, 0);
}

// A shift's minutes worked: start to end (or now) less its breaks
export function shiftMinutes(shift: WorkShift, now = new Date()): number {
  const end = shift.end ? ms(shift.end) : now.getTime();
  return Math.max(0, (end - ms(shift.start)) / 60_000 - shiftBreakMinutes(shift, now));
}

// The day's minutes on breaks, every shift
export const breakMinutes = (workday: Pick<Workday, 'shifts'>, now = new Date()) =>
  workday.shifts.reduce((total, shift) => total + shiftBreakMinutes(shift, now), 0);

// The day's minutes worked: every shift, less its breaks. The time between shifts isn't counted.
export const workedMinutes = (workday: Pick<Workday, 'shifts'>, now = new Date()) =>
  workday.shifts.reduce((total, shift) => total + shiftMinutes(shift, now), 0);

// "08:00–13:00" ("08:00–now" while it's going on)
export const shiftTimes = (shift: WorkShift) => `${clockTime(shift.start)}–${shift.end ? clockTime(shift.end) : 'now'}`;

// "7h 38m", "45m", "0m"
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours ? `${hours}h ${String(rest).padStart(2, '0')}m` : `${rest}m`;
}

// "08:02" (local), '' when missing
export const clockTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

// The day so far in one line, as on the Timeclock: "Since 08:02 · 3h 10m worked", "Not clocked in today"
export function clockDetail(workday: Workday | undefined, now = new Date()): string {
  const status = clockStatus(workday);
  if (!workday || status === 'off') return 'Not clocked in today';
  const worked = formatMinutes(workedMinutes(workday, now));
  const open = openShift(workday);
  if (status === 'working') return `Since ${clockTime(open?.start)} · ${worked} worked`;
  if (status === 'break') return `Break since ${clockTime(open?.breaks.find((entry) => !entry.end)?.start)} · ${worked} worked`;
  const breaks = workday.shifts.some((shift) => shift.breaks.length) ? ` · ${formatMinutes(breakMinutes(workday, now))} breaks` : '';
  return `${workday.shifts.map(shiftTimes).join(', ')} · ${worked} worked${breaks}`;
}

// A person's day on the Timeclock: today's, or yesterday's if it's still going (a shift past midnight)
export function currentDay(days: Workday[] | undefined, staffId: string | undefined, today: string): Workday | undefined {
  const mine = (days ?? []).filter((day) => day.staffId === staffId);
  const todays = mine.find((day) => day.day === today);
  const running = mine.find((day) => day.day !== today && openShift(day));
  return todays?.shifts.length ? todays : running ?? todays;
}

// How each clock status shows (Timeclock, the Laundry app's Hours button)
export const CLOCK_STATUS: Record<ClockStatus, { label: string; tone: BadgeTone }> = {
  off: { label: 'Not started', tone: 'muted' },
  working: { label: 'Working', tone: 'success' },
  break: { label: 'On a break', tone: 'warning' },
  finished: { label: 'Finished', tone: 'brand' },
};

// A time typed for a day ("07:55") as ISO. `after` = this time must be after it (a shift end, a break): when it's
// earlier, it's taken as the next day (past midnight).
export function timeOnDay(day: string, time: string, after?: string | null): string | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const date = new Date(`${day}T${time}:00`);
  if (after && date.getTime() < ms(after)) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

// The first day of the week (Monday) that a day falls in
export function weekStart(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  return addDays(day, -((date.getDay() + 6) % 7));
}

// "2026-12" → first and last day
export function monthRange(month: string): { from: string; to: string } {
  const [year, monthNumber] = month.split('-').map(Number);
  const last = new Date(year, monthNumber, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

export const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export const shiftMonth = (month: string, by: number) => {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year, monthNumber - 1 + by, 15);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

// What changed between the day before and after an edit, for the edit log. With the same number of shifts, each
// change on its own ("Start 08:02 → 07:55", "Shift 2: End none → 19:45"); a shift added or removed shows every
// shift before and after ("Shifts 08:00–13:00 → 08:00–13:00, 17:00–19:45").
export function describeChanges(before: Pick<Workday, 'shifts' | 'note'> | undefined, after: Pick<Workday, 'shifts' | 'note'>): string[] {
  if (!before) return ['Added the day by hand'];
  const changes: string[] = [];
  const show = (iso: string | null | undefined) => clockTime(iso) || 'none';
  const breakText = (breaks: WorkBreak[]) => breaks.map((entry) => `${show(entry.start)}–${show(entry.end)}`).join(', ') || 'none';
  const shiftText = (shifts: WorkShift[]) => shifts.map((shift) => `${show(shift.start)}–${show(shift.end)}`).join(', ') || 'none';
  if (before.shifts.length !== after.shifts.length) {
    changes.push(`Shifts ${shiftText(before.shifts)} → ${shiftText(after.shifts)}`);
    const breaksBefore = before.shifts.flatMap((shift) => shift.breaks);
    const breaksAfter = after.shifts.flatMap((shift) => shift.breaks);
    if (breakText(breaksBefore) !== breakText(breaksAfter)) changes.push(`Breaks ${breakText(breaksBefore)} → ${breakText(breaksAfter)}`);
  } else {
    after.shifts.forEach((shift, index) => {
      const old = before.shifts[index];
      const label = after.shifts.length > 1 ? `Shift ${index + 1}: ` : '';
      if (old.start !== shift.start) changes.push(`${label}Start ${show(old.start)} → ${show(shift.start)}`);
      if (old.end !== shift.end) changes.push(`${label}End ${show(old.end)} → ${show(shift.end)}`);
      if (breakText(old.breaks) !== breakText(shift.breaks)) changes.push(`${label}Breaks ${breakText(old.breaks)} → ${breakText(shift.breaks)}`);
    });
  }
  if ((before.note ?? '') !== after.note) changes.push('Note changed');
  return changes;
}
