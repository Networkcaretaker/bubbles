import type { Equipment, EquipmentStatus, EquipmentType } from '../types/equipment_interface';
import { labelFrom, plural } from './shared_functions';

// Labels for dropdowns, filters and badges

export const EQUIPMENT_TYPE_OPTIONS: { value: EquipmentType; label: string }[] = [
  { value: 'washer', label: 'Washer' },
  { value: 'dryer', label: 'Dryer' },
  { value: 'roller-iron', label: 'Roller iron' },
  { value: 'hand-iron', label: 'Hand iron' },
  { value: 'other', label: 'Other' },
];

export const EQUIPMENT_STATUS_OPTIONS: { value: EquipmentStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'out-of-service', label: 'Out of service' },
];

export const equipmentTypeLabel = (value?: EquipmentType) => labelFrom(EQUIPMENT_TYPE_OPTIONS, value);
export const equipmentStatusLabel = (value?: EquipmentStatus) => labelFrom(EQUIPMENT_STATUS_OPTIONS, value);

// Irons don't take loads, so capacity is only asked for other types
export const typeHasCapacity = (type: EquipmentType) => type !== 'roller-iron' && type !== 'hand-iron';

// "3 loads · 18 kg", or '' when nothing is set
export function formatCapacity(equipment: Pick<Equipment, 'capacityLoads' | 'capacityKg'>): string {
  const parts: string[] = [];
  if (equipment.capacityLoads) parts.push(plural(equipment.capacityLoads, 'load'));
  if (equipment.capacityKg) parts.push(`${equipment.capacityKg} kg`);
  return parts.join(' · ');
}

// "Miele PW 6080", or ''
export const makeAndModel = (equipment: Pick<Equipment, 'make' | 'model'>) =>
  [equipment.make, equipment.model].filter(Boolean).join(' ');
