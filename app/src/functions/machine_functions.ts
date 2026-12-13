import type { Equipment } from '../types/equipment_interface';
import type { Machine, MachineInfo, MachineServiceKind, MachineStatus } from '../types/machine_interface';
import type { Option } from './shared_functions';
import { labelFrom } from './shared_functions';

// A machine with its equipment's type, make, model, capacity and programs. A machine whose equipment is missing is
// shown as Other, with no programs.
export function withEquipment(machine: Machine, equipmentById: Map<string, Equipment>): MachineInfo {
  const equipment = equipmentById.get(machine.equipmentId);
  return {
    ...machine,
    type: equipment?.type ?? 'other',
    make: equipment?.make ?? '',
    model: equipment?.model ?? '',
    capacityLoads: equipment?.capacityLoads ?? null,
    capacityKg: equipment?.capacityKg ?? null,
    programs: equipment?.programs ?? [],
    equipmentName: equipment?.name ?? '',
  };
}

export const MACHINE_SERVICE_KIND_OPTIONS: Option<MachineServiceKind>[] = [
  { value: 'service', label: 'Service' },
  { value: 'repair', label: 'Repair' },
  { value: 'inspection', label: 'Inspection' },
];

export const machineServiceKindLabel = (kind?: MachineServiceKind) => labelFrom(MACHINE_SERVICE_KIND_OPTIONS, kind);

// Available / Out of service (the machine's own)
export const MACHINE_STATUS_OPTIONS: Option<MachineStatus>[] = [
  { value: 'available', label: 'Available' },
  { value: 'out-of-service', label: 'Out of service' },
];

export const machineStatusLabel = (value?: MachineStatus) => labelFrom(MACHINE_STATUS_OPTIONS, value);
