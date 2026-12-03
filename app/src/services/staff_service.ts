import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, friendlyError } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import type { StaffMember, StaffPrivate } from '../types/staff_interface';

// Staff (Feature Phase 8e): a user plus their work details (name, phone and email stay on the user record). The
// private details (rate, ID numbers, notes) are in staff/{id}/private/details, which only managers and the staff
// member themselves can read (firestore.rules).
const base = createCrudService<StaffMember>('staff', { label: 'staff member', labelPlural: 'staff' });

const EMPTY_PRIVATE: StaffPrivate = { hourlyRate: null, idNumber: '', socialSecurityNumber: '', notes: '' };
const privateRef = (id: string) => doc(db, 'staff', id, 'private', 'details');

// Every staff member is a user, and a user is one staff member at most
async function checked<T extends Partial<StaffMember>>(data: T, id?: string): Promise<T> {
  if ('userId' in data) {
    if (!data.userId) throw new AppError('Choose the user who is the staff member.', 'invalid');
    if ((await base.getAll()).some((member) => member.userId === data.userId && member.id !== id)) {
      throw new AppError('That user is already a staff member.', 'invalid');
    }
  }
  if (data.startDate && data.finishDate && data.finishDate < data.startDate) {
    throw new AppError('The finish date has to be after the start date.', 'invalid');
  }
  return data;
}

async function getPrivate(id: string): Promise<StaffPrivate> {
  try {
    const snap = await getDoc(privateRef(id));
    return { ...EMPTY_PRIVATE, ...(snap.exists() ? snap.data() : {}) } as StaffPrivate;
  } catch (error) {
    throw friendlyError('load the private details', error);
  }
}

async function savePrivate(id: string, details: StaffPrivate): Promise<void> {
  try {
    await setDoc(privateRef(id), {
      hourlyRate: details.hourlyRate,
      idNumber: details.idNumber.trim(),
      socialSecurityNumber: details.socialSecurityNumber.trim(),
      notes: details.notes.trim(),
    });
  } catch (error) {
    throw friendlyError('save the private details', error);
  }
}

// Only someone added by mistake: anyone with clocked days is set to Left instead, so their hours keep their name
async function remove(id: string): Promise<void> {
  let hasDays: boolean;
  try {
    hasDays = !(await getDocs(query(collection(db, 'workdays'), where('staffId', '==', id), limit(1)))).empty;
  } catch (error) {
    throw friendlyError('check the hours', error);
  }
  if (hasDays) throw new AppError('This staff member has hours on the Timeclock. Set them to Left instead of deleting them.', 'in-use');
  try {
    await deleteDoc(privateRef(id));
  } catch (error) {
    throw friendlyError('delete the private details', error);
  }
  await base.remove(id);
}

export const staffService = {
  ...base,
  create: async (data: NewRecord<StaffMember>) => base.create(await checked(data)),
  update: async (id: string, changes: RecordChanges<StaffMember>) => base.update(id, await checked(changes, id)),
  remove,
  getPrivate,
  savePrivate,
};
