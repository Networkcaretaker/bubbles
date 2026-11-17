import type { ProcessStep, ProcessStepType } from '../types/process_step_interface';
import type { BatchStatus } from '../types/batch_interface';
import type { EquipmentType } from '../types/equipment_interface';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

export const STEP_TYPE_OPTIONS: Option<ProcessStepType>[] = [
  { value: 'wash', label: 'Wash' },
  { value: 'dry', label: 'Dry' },
  { value: 'hang-dry', label: 'Hang dry' },
  { value: 'iron', label: 'Iron' },
  { value: 'treatment', label: 'Treatment' },
];

export const stepTypeLabel = (type?: ProcessStepType) => labelFrom(STEP_TYPE_OPTIONS, type);

// Which machines each kind of step uses. Hang drying uses none; treatment can use 'other' equipment if any.
export const STEP_EQUIPMENT_TYPES: Record<ProcessStepType, EquipmentType[]> = {
  wash: ['washer'],
  dry: ['dryer'],
  'hang-dry': [],
  iron: ['roller-iron', 'hand-iron'],
  treatment: ['other'],
};

// Wash and dry steps need a machine; iron steps need at least one iron
export const stepNeedsEquipment = (type: ProcessStepType) => type === 'wash' || type === 'dry' || type === 'iron';

// Ironing can use several pieces at once (roller + hand iron); a wash or dry uses one machine
export const stepAllowsSeveralEquipment = (type: ProcessStepType) => type === 'iron' || type === 'treatment';

// Starting a step moves its batches to this status
export const BATCH_STATUS_FOR_STEP: Record<ProcessStepType, BatchStatus> = {
  wash: 'washing',
  dry: 'drying',
  'hang-dry': 'drying',
  iron: 'ironing',
  treatment: 'treatment',
};

// Still running: started, not finished
export const isRunning = (step: Pick<ProcessStep, 'endedAt'>) => !step.endedAt;

// Start time + minutes, or null when the minutes aren't known
export function expectedEnd(startedAt: string, minutes: number | null | undefined): string | null {
  if (!minutes) return null;
  return new Date(new Date(startedAt).getTime() + minutes * 60_000).toISOString();
}

// "09:10" today, else "Tue 16 Nov 09:10"
export function formatStepTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;
  return `${date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ${time}`;
}

// "45 min", "1 h 20 min"
export function formatMinutes(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  if (whole < 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// How long a finished step took, or how long a running one has been going
export const stepMinutes = (step: Pick<ProcessStep, 'startedAt' | 'endedAt'>, now = new Date()) =>
  ((step.endedAt ? new Date(step.endedAt) : now).getTime() - new Date(step.startedAt).getTime()) / 60_000;

// Newest first, running steps on top
export const sortSteps = <T extends Pick<ProcessStep, 'startedAt' | 'endedAt'>>(steps: T[]) =>
  [...steps].sort((a, b) => Number(isRunning(b)) - Number(isRunning(a)) || b.startedAt.localeCompare(a.startedAt));
