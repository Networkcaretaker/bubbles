import type { Equipment } from './equipment_interface';
import type { Note } from './note_interface';
import type { CreatedBy, Timestamp } from './shared_interface';

// Available or out of service: the physical machine's own (James, 2026-12-12), e.g. Washer 3 waiting for a repair
export type MachineStatus = 'available' | 'out-of-service';

// Auto Run on a washer (James, 2026-12-08): the server (functions/src/autoRun.ts) finishes the running wash at its
// expected end, then 1 minute later starts the next batch in the machine's queue, with `by` as who did it. It stops
// itself when the queue is empty, the next cycle has no time, or the machine goes out of service.
// Keep in step with functions/src/autoRun.ts
export interface MachineAutoRun {
  by: { uid: string; name: string }; // Who turned it on: the operator on the washes it starts
  since: string; // ISO date-time
  lastEndedAt?: string | null; // When it last finished a wash: the next starts a minute after
}

// Why Auto Run last stopped, shown on the machine (e.g. "Queue empty")
export interface MachineAutoRunStop {
  at: string;
  reason: string;
}

// One physical machine, e.g. "Washer 3" (James, 2026-12-12). Its type, make, model, capacity and programs come from
// its equipment (Setup → Equipment), which several machines can share; nothing of the equipment is copied here.
// Process steps (machineIds) and queued batches (queue.machineId) point at machines. Stored in 'machines'.
// The machines made from the equipment records on 2026-12-12 kept their ids, so older history still points right.
export interface Machine {
  id: string;
  name: string; // Can differ from the equipment's name
  equipmentId: string;
  status: MachineStatus;
  autoRun?: MachineAutoRun | null; // Washers: on while set
  autoRunStop?: MachineAutoRunStop | null;
  notes: Note[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}

// A machine with what it gets from its equipment, for screens (machine_functions.withEquipment)
export type MachineInfo = Machine &
  Pick<Equipment, 'type' | 'make' | 'model' | 'capacityLoads' | 'capacityKg' | 'programs'> & {
    equipmentName: string; // '' when the equipment is missing
  };

export type MachineServiceKind = 'service' | 'repair' | 'inspection';

// One service visit or repair on a machine (James, 2026-12-12), e.g. "Annual service by Lavamac, €180".
// Stored in 'machine-services'.
export interface MachineService {
  id: string;
  machineId: string;
  vendorId: string | null; // Who did it (a vendor of type Machine service & repair), or none (done in-house)
  date: string; // Day it was done, "2026-12-12"
  kind: MachineServiceKind;
  description: string; // What was done
  cost: number | null; // Without IVA
  reference: string; // The vendor's invoice or job number
  nextDue: string | null; // Next service due, "2027-06-12"
  note: string;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}
