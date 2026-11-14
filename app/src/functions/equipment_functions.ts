import type { Equipment, EquipmentStatus, EquipmentType } from '../types/equipment_interface';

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

const labelFrom = <T extends string>(options: { value: T; label: string }[], value?: T | null) =>
  options.find((option) => option.value === value)?.label ?? value ?? '';

export const equipmentTypeLabel = (value?: EquipmentType) => labelFrom(EQUIPMENT_TYPE_OPTIONS, value);
export const equipmentStatusLabel = (value?: EquipmentStatus) => labelFrom(EQUIPMENT_STATUS_OPTIONS, value);

// Irons don't take loads, so capacity is only asked for other types
export const typeHasCapacity = (type: EquipmentType) => type !== 'roller-iron' && type !== 'hand-iron';

// Turns typed text into a number above 0, or null when empty or not valid
export function toPositiveNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const number = Number(value.replace(',', '.'));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 10) / 10 : null;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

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
