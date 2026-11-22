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
export interface EquipmentProgram {
  name: string;
  minutes: number | null; // Approx duration, used later to work out when a step ends
  temperature?: number | null; // °C
  heatLevel?: HeatLevel | null; // Instead of °C (not for washers)
  spin?: number | null; // rpm, washers only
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
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
