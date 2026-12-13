import type { CreatedBy, Timestamp } from './shared_interface';

// Fixed in code so process steps can rely on 'washer' and 'dryer'. Add new types here when needed.
export type EquipmentType = 'washer' | 'dryer' | 'roller-iron' | 'hand-iron' | 'other';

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

// A kind of machine and its setup, e.g. "Electrolux W5180H" with its programs. Stored in 'equipment'. Since 2026-12-12
// (James) the physical machines are in 'machines' (machine_interface.ts), each linked to one of these; several can
// share one. Status, Auto Run and notes are the machine's.
export interface Equipment {
  id: string;
  name: string;
  type: EquipmentType;
  make: string;
  model: string;
  capacityLoads: number | null; // How many loads it holds (not used for irons)
  capacityKg: number | null;
  programs: EquipmentProgram[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
