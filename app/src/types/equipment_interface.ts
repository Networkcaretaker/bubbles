import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

// Fixed in code so process steps can rely on 'washer' and 'dryer'. Add new types here when needed.
export type EquipmentType = 'washer' | 'dryer' | 'roller-iron' | 'hand-iron' | 'other';

// 'In use' isn't stored: it will be worked out from unfinished process steps (workflow Phase 5)
export type EquipmentStatus = 'available' | 'out-of-service';

// For machines set by a dial rather than in °C
export type HeatLevel = 'low' | 'medium' | 'high';

// A program or setting on the machine itself, e.g. "Cotton 60" (55 min, 60 °C, 1400 rpm).
// Washers: temperature in °C and spin. Dryers, irons and other: temperature in °C or a heat level (one or the other),
// no spin. Not set on programs added before 2026-11-17.
// Cycle and pinned from 2026-12-08 (James): the name can be our own ("Quick Bedding") with the machine's own cycle
// ("Rapid") beside it, and up to 5 programs can be pinned to show first (the Laundry app will use them).
export interface EquipmentProgram {
  name: string;
  cycle?: string; // The cycle's name on the machine itself, when the program's name is our own; '' or missing = same
  pinned?: boolean; // At most MAX_PINNED_PROGRAMS per machine
  minutes: number | null; // Approx duration, used later to work out when a step ends
  temperature?: number | null; // °C
  heatLevel?: HeatLevel | null; // Instead of °C (not for washers)
  spin?: number | null; // rpm, washers only
}

// Auto Run on a washer (James, 2026-12-08): the server (functions/src/autoRun.ts) finishes the running wash at its
// expected end, then 1 minute later starts the next batch in the machine's queue, with `by` as who did it. It stops
// itself when the queue is empty, the next cycle has no time, or the machine goes out of service.
// Keep in step with functions/src/autoRun.ts
export interface EquipmentAutoRun {
  by: { uid: string; name: string }; // Who turned it on: the operator on the washes it starts
  since: string; // ISO date-time
  lastEndedAt?: string | null; // When it last finished a wash: the next starts a minute after
}

// Why Auto Run last stopped, shown on the machine (e.g. "Queue empty")
export interface EquipmentAutoRunStop {
  at: string;
  reason: string;
}

// A machine or piece of equipment, e.g. "Washer 3". Stored in 'equipment'.
export interface Equipment {
  id: string;
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  make: string;
  model: string;
  capacityLoads: number | null; // How many loads it holds (not used for irons)
  capacityKg: number | null;
  programs: EquipmentProgram[];
  notes: Note[];
  autoRun?: EquipmentAutoRun | null; // Washers: on while set
  autoRunStop?: EquipmentAutoRunStop | null;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
