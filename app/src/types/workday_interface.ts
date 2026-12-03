import type { CreatedBy } from './shared_interface';

// Staff timeclock (Feature Phase 8, James 2026-12-03): one document per staff member per day, id "{staffId}_{day}".
// One shift a day (start → end) with any number of breaks. A shift past midnight belongs to the day it started.
export interface WorkBreak {
  start: string; // ISO time
  end: string | null; // null = on the break now
}

// One change made by hand, kept on the day: "Start 08:02 → 07:55"
export interface WorkdayEdit {
  at: string;
  by: CreatedBy;
  text: string;
}

export interface Workday {
  id: string; // "{staffId}_{day}"
  staffId: string;
  name: string; // The staff member's name when the day was started
  day: string; // "2026-12-03", the shift's start day
  start: string | null; // ISO time. null only on a day added by hand without a start yet
  end: string | null; // null = still working
  breaks: WorkBreak[];
  note: string;
  edits: WorkdayEdit[];
  createdBy: CreatedBy;
  createdAt: string;
  updatedBy?: CreatedBy;
  updatedAt?: string;
}

// Where someone is right now, worked out from their day
export type ClockStatus = 'off' | 'working' | 'break' | 'finished';
