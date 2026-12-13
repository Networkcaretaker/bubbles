import type { ProcessStep, ProcessStepType } from '../types/process_step_interface';
import type { BatchItemLine, BatchStatus } from '../types/batch_interface';
import type { EquipmentType } from '../types/equipment_interface';
import type { MachineInfo } from '../types/machine_interface';
import type { CatalogItem, ItemCategory } from '../types/item_interface';
import type { WashProgram } from '../types/wash_program_interface';
import type { ClientJob } from '../types/client_job_interface';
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
  'hang-dry': 'hang-drying', // James, 2026-12-09 (before: Drying)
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

// ---------- Machines at a glance ----------

export type MachineState = 'free' | 'running' | 'out-of-service';

export interface MachineStatus {
  state: MachineState;
  step?: ProcessStep; // The running step using it
  minutesLeft?: number | null; // Until the expected end; below 0 = overrunning; null = no expected end
}

// Running steps by the machines they use (a step on a roller and a hand iron marks both)
export function runningByMachine(running: ProcessStep[]): Map<string, ProcessStep> {
  const map = new Map<string, ProcessStep>();
  for (const step of running) for (const id of step.machineIds) if (!map.has(id)) map.set(id, step);
  return map;
}

// Out of service, running (with time left), or free
export function machineStatus(machine: Pick<MachineInfo, 'id' | 'status'>, running: Map<string, ProcessStep>, now = new Date()): MachineStatus {
  const step = running.get(machine.id);
  if (step) {
    const minutesLeft = step.expectedEndAt ? (new Date(step.expectedEndAt).getTime() - now.getTime()) / 60_000 : null;
    return { state: 'running', step, minutesLeft };
  }
  return { state: machine.status === 'out-of-service' ? 'out-of-service' : 'free' };
}

// "ends 10:05 (in 12 min)", "ends about now", "overrunning by 5 min", or "since 09:10" when there's no expected end
export function formatTimeLeft(status: MachineStatus, now = new Date()): string {
  if (!status.step) return '';
  if (status.minutesLeft === null || status.minutesLeft === undefined) return `since ${formatStepTime(status.step.startedAt, now)}`;
  const left = Math.round(status.minutesLeft);
  if (left > 0) return `ends ${formatStepTime(status.step.expectedEndAt as string, now)} (in ${formatMinutes(left)})`;
  if (left === 0) return 'ends about now';
  return `overrunning by ${formatMinutes(-left)}`;
}

// ---------- Suggestions for a new step ----------

// The smallest free, in-service machine of the right kind that holds the loads; if none is big enough, the biggest
// free one. Machines without a capacity count as fitting. Undefined when nothing is free.
export function suggestMachine<T extends Pick<MachineInfo, 'id' | 'type' | 'status' | 'capacityLoads'>>(
  machines: T[],
  type: ProcessStepType,
  running: Map<string, ProcessStep>,
  loads: number,
): T | undefined {
  const free = machines.filter((m) => STEP_EQUIPMENT_TYPES[type].includes(m.type) && m.status !== 'out-of-service' && !running.has(m.id));
  const size = (m: T) => m.capacityLoads ?? Number.POSITIVE_INFINITY;
  const fitting = free.filter((m) => size(m) >= loads).sort((a, b) => size(a) - size(b));
  if (fitting.length) return fitting[0];
  return [...free].sort((a, b) => size(b) - size(a))[0];
}

// The item category with the most items in the lines (ties: the first one counted)
export function mainCategory(lines: Pick<BatchItemLine, 'itemId' | 'quantity'>[], items: Map<string, Pick<CatalogItem, 'category'>>): ItemCategory | undefined {
  const counts = new Map<ItemCategory, number>();
  for (const line of lines) {
    const category = items.get(line.itemId)?.category;
    if (category) counts.set(category, (counts.get(category) ?? 0) + line.quantity);
  }
  let best: ItemCategory | undefined;
  for (const [category, count] of counts) if (best === undefined || count > (counts.get(best) ?? 0)) best = category;
  return best;
}

// The recipe for a category: the Client Job's override first, else the category's default. Inactive ones are skipped.
export function suggestRecipe<T extends Pick<WashProgram, 'id' | 'status' | 'defaultFor'>>(
  category: ItemCategory | undefined,
  recipes: T[],
  job?: Pick<ClientJob, 'washProgramOverrides'>,
): T | undefined {
  if (!category) return undefined;
  const active = recipes.filter((recipe) => recipe.status !== 'inactive');
  const overrideId = job?.washProgramOverrides?.find((entry) => entry.category === category)?.washProgramId;
  return active.find((recipe) => recipe.id === overrideId) ?? active.find((recipe) => recipe.defaultFor?.includes(category));
}

// The machine program used most recently with this recipe on this machine ('' when never)
export function lastProgramFor(steps: Pick<ProcessStep, 'machineIds' | 'machineProgram' | 'startedAt'>[], machineId: string): string {
  return (
    [...steps]
      .filter((step) => step.machineIds.includes(machineId) && step.machineProgram)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]?.machineProgram ?? ''
  );
}

// ---------- Drying ----------

// How many of a batch's loads its dry steps have dried so far (running ones count: the loads are in the dryer).
// A dry step that didn't record loads counts as the whole batch.
export function loadsDried(batchId: string, steps: Pick<ProcessStep, 'type' | 'batches'>[], batchLoads: number | null | undefined): number {
  let dried = 0;
  for (const step of steps) {
    if (step.type !== 'dry') continue;
    const entry = step.batches.find((b) => b.batchId === batchId);
    if (entry) dried += entry.loads ?? batchLoads ?? 1;
  }
  return dried;
}

// Loads still to dry (at least 1, so a new dry step always starts with something); null when the batch has no loads
export const loadsLeftToDry = (batchLoads: number | null | undefined, dried: number) =>
  batchLoads ? Math.max(1, batchLoads - dried) : null;

// Hang drying takes a day or two; the operator picks which when starting it
export const HANG_DRY_DAY_OPTIONS = [
  { value: '1', label: '1 day' },
  { value: '2', label: '2 days' },
] as const;

export const hangDryEnd = (startedAt: string, days: number) => new Date(new Date(startedAt).getTime() + days * 24 * 60 * 60_000).toISOString();

// Newest first, running steps on top
export const sortSteps = <T extends Pick<ProcessStep, 'startedAt' | 'endedAt'>>(steps: T[]) =>
  [...steps].sort((a, b) => Number(isRunning(b)) - Number(isRunning(a)) || b.startedAt.localeCompare(a.startedAt));
