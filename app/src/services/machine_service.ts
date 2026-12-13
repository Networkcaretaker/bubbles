import { doc, orderBy, updateDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, friendlyError, listWhere, updatedFields } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Machine, MachineAutoRun, MachineService } from '../types/machine_interface';

const base = createCrudService<Machine>('machines', { label: 'machine', sort: [orderBy('name')] });

function checked<T extends Partial<Machine>>(data: T): T {
  const result: T = { ...data };
  if ('name' in data) {
    const name = (data.name ?? '').trim();
    if (!name) throw new AppError('A machine needs a name, e.g. Washer 3.', 'invalid');
    result.name = name;
  }
  if ('equipmentId' in data && !data.equipmentId) throw new AppError('Choose the machine’s equipment.', 'invalid');
  return result;
}

export const machineService = {
  ...base,
  create: (data: NewRecord<Machine>) => base.create(checked({ ...data, notes: data.notes ?? [] })),
  update: (id: string, changes: RecordChanges<Machine>) => base.update(id, checked(changes)),

  // Turns Auto Run on (with who and when) or off (null, with why). Not in the activity log: it changes often.
  async setAutoRun(id: string, autoRun: MachineAutoRun | null, reason = 'Stopped'): Promise<void> {
    try {
      const at = new Date().toISOString();
      await updateDoc(doc(db, 'machines', id), { autoRun, autoRunStop: autoRun ? null : { at, reason }, ...updatedFields(at) });
    } catch (error) {
      throw friendlyError(autoRun ? 'turn Auto Run on' : 'stop Auto Run', error);
    }
  },

  // Refused once process steps, a queue or service records use it (they're its history)
  async remove(id: string): Promise<void> {
    const machine = await base.getOne(id);
    await assertNotInUse(machine.name, USED_BY.machines, id, 'Set it to Out of service instead.');
    await base.remove(id);
  },
};

// Service visits and repairs (James, 2026-12-12), newest first
const servicingBase = createCrudService<MachineService>('machine-services', { label: 'service record', sort: [orderBy('date', 'desc')] });

function checkedService<T extends Partial<MachineService>>(data: T): T {
  const result: T = { ...data };
  if ('date' in data && !data.date) throw new AppError('Enter the day it was done.', 'invalid');
  if ('description' in data) {
    const description = (data.description ?? '').trim();
    if (!description) throw new AppError('Say what was done, e.g. Annual service, new door seal.', 'invalid');
    result.description = description;
  }
  if ('cost' in data && data.cost != null && (!Number.isFinite(data.cost) || data.cost < 0)) throw new AppError('The cost must be 0 or more.', 'invalid');
  if ('reference' in data) result.reference = (data.reference ?? '').trim();
  if ('note' in data) result.note = (data.note ?? '').trim();
  return result;
}

export const servicingService = {
  ...servicingBase,
  create: (data: NewRecord<MachineService>) => servicingBase.create(checkedService(data)),
  update: (id: string, changes: RecordChanges<MachineService>) => servicingBase.update(id, checkedService(changes)),
  // A machine's records, newest first (sorted here, so no extra index is needed)
  getForMachine: async (machineId: string) =>
    (await listWhere<MachineService>('machine-services', 'machineId', machineId, 'load the machine’s service records')).sort((a, b) => b.date.localeCompare(a.date)),
};
