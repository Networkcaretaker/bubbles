import type { CreatedBy } from './shared_interface';

// Staff timeclock (Feature Phase 8, James 2026-12-03): one document per staff member per day, id "{staffId}_{day}".
// A day has one or more shifts (James, 2026-12-06: Start again after Stop is a new shift, so the time between isn't
// counted), each with any number of breaks. A shift past midnight belongs to the day it started.
export interface WorkBreak {
  start: string; // ISO time
  end: string | null; // null = on the break now
}

export interface WorkShift {
  start: string; // ISO time
  end: string | null; // null = still working (only the last shift)
  breaks: WorkBreak[];
}

// One change made by hand, kept on the day: "Shifts 08:02–16:30 → 07:55–16:30"
export interface WorkdayEdit {
  at: string;
  by: CreatedBy;
  text: string;
}

export interface Workday {
  id: string; // "{staffId}_{day}"
  staffId: string;
  name: string; // The staff member's name when the day was started
  day: string; // "2026-12-03", the day the first shift started
  shifts: WorkShift[]; // In order; empty = not started
  note: string;
  edits: WorkdayEdit[];
  createdBy: CreatedBy;
  createdAt: string;
  updatedBy?: CreatedBy;
  updatedAt?: string;
}

// Where someone is right now, worked out from their day
export type ClockStatus = 'off' | 'working' | 'break' | 'finished';
