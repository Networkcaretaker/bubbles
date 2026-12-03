import type { AppUser } from '../types/user_interface';
import type { StaffMember } from '../types/staff_interface';
import type { ClockStatus, WorkBreak, Workday } from '../types/workday_interface';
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

export function clockStatus(workday: Workday | undefined): ClockStatus {
  if (!workday?.start) return 'off';
  if (workday.end) return 'finished';
  return workday.breaks.some((entry) => !entry.end) ? 'break' : 'working';
}

const ms = (iso: string) => new Date(iso).getTime();

// Minutes on breaks (an open break counts up to now, or to the end of the shift)
export function breakMinutes(workday: Pick<Workday, 'breaks' | 'end'>, now = new Date()): number {
  const until = workday.end ? ms(workday.end) : now.getTime();
  return workday.breaks.reduce((total, entry) => {
    const end = entry.end ? ms(entry.end) : until;
    return total + Math.max(0, end - ms(entry.start)) / 60_000;
  }, 0);
}

// Minutes worked: start to end (or now) less the breaks
export function workedMinutes(workday: Pick<Workday, 'start' | 'end' | 'breaks'>, now = new Date()): number {
  if (!workday.start) return 0;
  const end = workday.end ? ms(workday.end) : now.getTime();
  return Math.max(0, (end - ms(workday.start)) / 60_000 - breakMinutes(workday, now));
}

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

// What changed between the day before and after an edit, for the edit log ("Start 08:02 → 07:55")
export function describeChanges(
  before: Pick<Workday, 'start' | 'end' | 'breaks' | 'note'> | undefined,
  after: Pick<Workday, 'start' | 'end' | 'breaks' | 'note'>,
): string[] {
  const changes: string[] = [];
  const show = (iso: string | null | undefined) => clockTime(iso) || 'none';
  if (!before) return ['Added the day by hand'];
  if (before.start !== after.start) changes.push(`Start ${show(before.start)} → ${show(after.start)}`);
  if (before.end !== after.end) changes.push(`End ${show(before.end)} → ${show(after.end)}`);
  const breakText = (breaks: WorkBreak[]) => breaks.map((entry) => `${show(entry.start)}–${show(entry.end)}`).join(', ') || 'none';
  if (breakText(before.breaks) !== breakText(after.breaks)) changes.push(`Breaks ${breakText(before.breaks)} → ${breakText(after.breaks)}`);
  if ((before.note ?? '') !== after.note) changes.push('Note changed');
  return changes;
}
