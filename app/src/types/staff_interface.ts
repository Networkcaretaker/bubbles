import type { UserRole } from './user_interface';
import type { BaseRecord } from '../services/firebase/crud';

// Staff (Feature Phase 8e, James 2026-12-03). Not every user is staff (developers, clients later), so a staff member
// is a user plus their work details. Name, phone and email stay on the user record (not copied here); their hours
// (workdays) belong to the staff member.
export type StaffStatus = 'active' | 'left';

export interface StaffMember extends BaseRecord {
  userId: string; // Their login (one staff member per user)
  status: StaffStatus; // Left: off the Timeclock, still in Hours
  startDate: string | null; // "2026-03-01"
  finishDate: string | null; // When they left, for reference
  contractHours: number | null; // Per week
}

// A staff member with their name, phone and email from the user record, for showing them
export interface NamedStaff extends StaffMember {
  name: string;
  phone: string;
  email: string;
  role: UserRole | null; // The user's role (null if the user is missing)
}

// What the staff form edits
export type StaffValues = Pick<StaffMember, 'userId' | 'status' | 'startDate' | 'finishDate' | 'contractHours'>;

// Sensitive details in their own record (staff/{id}/private/details): only owners, managers, developers and the
// staff member themselves can read it
export interface StaffPrivate {
  hourlyRate: number | null; // € per hour
  idNumber: string; // DNI / NIE
  socialSecurityNumber: string; // NSS
  notes: string;
}
