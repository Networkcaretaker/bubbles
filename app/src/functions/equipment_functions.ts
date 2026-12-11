import type { Equipment, EquipmentProgram, EquipmentStatus, EquipmentType, HeatLevel } from '../types/equipment_interface';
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

// Program settings by type: only washers spin; washers are set in °C, the rest in °C or a heat level
export const typeHasSpin = (type: EquipmentType) => type === 'washer';
export const typeHasHeatLevel = (type: EquipmentType) => type !== 'washer';

export const HEAT_LEVEL_OPTIONS: { value: HeatLevel; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const heatLevelLabel = (value?: HeatLevel | null) => labelFrom(HEAT_LEVEL_OPTIONS, value ?? undefined);

// "60 °C · 1400 rpm · about 55 min" / "Low heat · about 45 min", or '' when nothing is set.
// Settings the type doesn't use (e.g. spin left over after a washer became a dryer) aren't shown.
export function formatProgramSettings(program: EquipmentProgram, type: EquipmentType): string {
  const parts: string[] = [];
  if (program.heatLevel && typeHasHeatLevel(type)) parts.push(`${heatLevelLabel(program.heatLevel)} heat`);
  else if (program.temperature) parts.push(`${program.temperature} °C`);
  if (program.spin && typeHasSpin(type)) parts.push(`${program.spin} rpm`);
  if (program.minutes) parts.push(`about ${program.minutes} min`);
  return parts.join(' · ');
}

// Up to 5 programs a machine can have pinned (James, 2026-12-08)
export const MAX_PINNED_PROGRAMS = 5;

// "Quick Bedding (Rapid)": the program's name, with the machine's own cycle name when it's different
export function programLabel(program: Pick<EquipmentProgram, 'name' | 'cycle'>): string {
  const cycle = program.cycle?.trim();
  return cycle && cycle.toLowerCase() !== program.name.trim().toLowerCase() ? `${program.name} (${cycle})` : program.name;
}

// Pinned programs first, otherwise in the order they were entered
export const pinnedFirst = <T extends Pick<EquipmentProgram, 'pinned'>>(programs: T[]): T[] =>
  [...programs].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

// The programs to offer first (James, 2026-12-08): the pinned ones (plus the one already chosen, if it isn't), or all
// when none are pinned; `others` are the rest, behind a "Show other programs" button
export function pinnedPrograms<T extends Pick<EquipmentProgram, 'name' | 'pinned'>>(programs: T[], chosen?: string | null): { shown: T[]; others: T[] } {
  if (!programs.some((program) => program.pinned)) return { shown: programs, others: [] };
  const first = (program: T) => Boolean(program.pinned) || (Boolean(chosen) && program.name === chosen);
  return { shown: programs.filter(first), others: programs.filter((program) => !first(program)) };
}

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

// The queue a machine takes batches from (James, 2026-12-11): washers the wash queue, dryers the dry queue, roller and
// hand irons the iron queue. Other equipment has none.
export function queueKindOf(type: EquipmentType): 'wash' | 'dry' | 'iron' | null {
  if (type === 'washer') return 'wash';
  if (type === 'dryer') return 'dry';
  if (type === 'roller-iron' || type === 'hand-iron') return 'iron';
  return null;
}
