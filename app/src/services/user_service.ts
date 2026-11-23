import { orderBy } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase/config';
import { changedFields, createCrudService } from './firebase/crud';
import { logActivity } from './activity_service';
import type { RecordChanges } from './firebase/crud';
import type { AppUser, NameDisplay, UserRole } from '../types/user_interface';
import { displayNameFrom, nameParts } from '../functions/user_functions';

export interface NewUser {
  nameFirst: string;
  nameLast: string;
  nameDisplay: NameDisplay;
  email: string;
  phone: string;
  whatsapp: boolean;
  role: UserRole;
  password: string;
}

// Calls a Cloud Function. Its error messages are already written for people, so pass them on.
async function callFunction<Data, Result>(name: string, data: Data): Promise<Result> {
  try {
    const result = await httpsCallable<Data, Result>(functions, name)(data);
    return result.data;
  } catch (error) {
    console.error(`Cloud Function ${name} failed:`, error);
    throw new Error(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
  }
}

// Logged by hand below: adding, changing and deleting users go through Cloud Functions, not the base service
const base = createCrudService<AppUser>('users', { label: 'user', sort: [orderBy('name')], activity: false });
const logUser = (action: 'create' | 'update' | 'delete' | 'other', id: string, name: string, extra = {}) =>
  logActivity({ action, collection: 'users', recordId: id, type: 'user', label: name, ...extra });

// Reading uses Firestore directly. Adding, editing and deleting go through
// Cloud Functions (functions/src/index.ts) because they also change the person's login.
export const userService = {
  ...base,

  async createWithLogin(user: NewUser): Promise<AppUser> {
    const created = await callFunction<NewUser, AppUser>('createUser', user);
    logUser('create', created.id ?? created.uid, displayNameFrom(user.nameFirst, user.nameLast, user.nameDisplay));
    return created;
  },

  async update(id: string, changes: RecordChanges<AppUser>): Promise<AppUser> {
    // Email is the login, so it's never sent (it can't be changed after creation). The shown `name` is worked out
    // from the name parts by the Cloud Function.
    const { nameFirst, nameLast, nameDisplay, phone, whatsapp, status, role } = changes;
    const before = await base.getOne(id);
    // Only the fields being changed (left-out ones would arrive as null)
    const sent = Object.fromEntries(Object.entries({ nameFirst, nameLast, nameDisplay, phone, whatsapp, status, role }).filter(([, value]) => value !== undefined));
    await callFunction('updateUser', { id, changes: sent });
    const fields = changedFields({ ...before, ...nameParts(before) } as unknown as Record<string, unknown>, { nameFirst, nameLast, nameDisplay, phone, whatsapp, status, role });
    const parts = { ...nameParts(before), ...Object.fromEntries(Object.entries({ nameFirst, nameLast, nameDisplay }).filter(([, v]) => v !== undefined)) };
    if (fields.length) logUser('update', id, displayNameFrom(parts.nameFirst, parts.nameLast, parts.nameDisplay), { fields });
    return base.getOne(id);
  },

  // Someone who can edit users sets another person's password (not their own: see authService.changePassword)
  async setPassword(id: string, password: string): Promise<void> {
    await callFunction('setUserPassword', { id, password });
    const user = await base.getOne(id).catch(() => undefined);
    logUser('other', id, user?.name ?? '', { detail: 'Set a new password for' });
  },

  async remove(id: string): Promise<void> {
    const user = await base.getOne(id).catch(() => undefined);
    await callFunction('deleteUser', { id });
    logUser('delete', id, user?.name ?? '');
  },
};
