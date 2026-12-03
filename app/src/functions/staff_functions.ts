import type { BadgeTone } from '../components/ui/Badge';
import type { AppUser, UserRole } from '../types/user_interface';
import type { NamedStaff, StaffMember, StaffStatus, StaffValues } from '../types/staff_interface';
import { formatDay } from './shared_functions';

// Who can add and change staff, see private details, and edit anyone's hours. Also in firestore.rules.
export const STAFF_MANAGER_ROLES: UserRole[] = ['owner', 'manager', 'developer'];
export const canManageStaff = (user: Pick<AppUser, 'role'> | null | undefined) => Boolean(user && STAFF_MANAGER_ROLES.includes(user.role));

export const STAFF_STATUS_OPTIONS: { value: StaffStatus; label: string; tone: BadgeTone }[] = [
  { value: 'active', label: 'Active', tone: 'success' },
  { value: 'left', label: 'Left', tone: 'muted' },
];
export const staffStatusInfo = (status: StaffStatus) => STAFF_STATUS_OPTIONS.find((option) => option.value === status) ?? STAFF_STATUS_OPTIONS[0];

// Staff with their name, phone and email from their user record
export function withNames(staff: StaffMember[], users: AppUser[]): NamedStaff[] {
  return staff.map((member) => {
    const user = users.find((entry) => entry.id === member.userId);
    return { ...member, name: user?.name ?? 'Unknown user', phone: user?.phone ?? '', email: user?.email ?? '', role: user?.role ?? null };
  });
}

// The staff member linked to a login
export const staffForUser = <T extends StaffMember>(staff: T[] | undefined, uid: string | undefined) =>
  uid ? (staff ?? []).find((member) => member.userId === uid) : undefined;

export const NEW_STAFF: StaffValues = { userId: '', status: 'active', startDate: null, finishDate: null, contractHours: null };

// "1 Mar 2026 – 30 Nov 2026", "Since 1 Mar 2026", '' when not set
export const workDates = (member: Pick<StaffMember, 'startDate' | 'finishDate'>) =>
  member.finishDate
    ? `${member.startDate ? formatDay(member.startDate) : '?'} – ${formatDay(member.finishDate)}`
    : member.startDate
      ? `Since ${formatDay(member.startDate)}`
      : '';

export const byName =(a: NamedStaff, b: NamedStaff) => a.name.localeCompare(b.name);
