import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

// Fixed in code so process steps can rely on 'washer' and 'dryer'. Add new types here when needed.
export type EquipmentType = 'washer' | 'dryer' | 'roller-iron' | 'hand-iron' | 'other';

// 'In use' isn't stored: it will be worked out from unfinished process steps (workflow Phase 5)
export type EquipmentStatus = 'available' | 'out-of-service';

// A program or setting on the machine itself, e.g. "Cotton 60" (55 min)
export interface EquipmentProgram {
  name: string;
  minutes: number | null; // Approx duration, used later to work out when a step ends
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
}
