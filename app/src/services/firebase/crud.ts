import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { QueryConstraint, UpdateData, DocumentData } from 'firebase/firestore';
import { FirebaseError } from 'firebase/app';
import { auth, db } from './config';
import type { CreatedBy, Timestamp } from '../../types/shared_interface';
import { logActivity } from '../activity_service';

// Every saved record has an id (the Firestore document id), timestamps, who created it and who changed it last
export interface BaseRecord {
  id: string;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Missing on records last changed before 2026-11-22
}

// What you pass in to create a record: everything except what's filled in automatically
export type NewRecord<T extends BaseRecord> = Omit<T, 'id' | 'timestamp' | 'createdBy' | 'updatedBy'>;

// The signed-in person. The login's display name is kept the same as their user record's name
// (useLoginNameSync), so the record is only read when the login has no name yet.
export async function currentUserStamp(): Promise<CreatedBy | undefined> {
  const user = auth.currentUser;
  if (!user) return undefined;
  if (user.displayName) return { uid: user.uid, name: user.displayName };
  let name = '';
  try {
    name = ((await getDoc(doc(db, 'users', user.uid))).data()?.name as string) ?? '';
  } catch {
    // Not critical: fall back below
  }
  return { uid: user.uid, name: name || user.displayName || user.email || 'Unknown' };
}

// What you pass in to update a record: any of the fields
export type RecordChanges<T extends BaseRecord> = Partial<NewRecord<T>>;

// The fields to add to every update: when, and who (the login's name, kept the same as their user record's).
// Synchronous, so it can go straight into a transaction or batch:
//   transaction.update(ref, { status, ...updatedFields() })   or   updatedFields(now) to share a time
export function updatedFields(at = new Date().toISOString()): { 'timestamp.updatedAt': string; updatedBy?: CreatedBy } {
  const user = auth.currentUser;
  const updatedBy = user ? { uid: user.uid, name: user.displayName || user.email || 'Unknown' } : undefined;
  return { 'timestamp.updatedAt': at, ...(updatedBy ? { updatedBy } : {}) };
}

// Values compared by content (key order doesn't matter; blank, null and missing count as the same), for working out
// which fields really changed
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const blank = (value: unknown) => value === undefined || value === null || value === '';
  if (blank(a) && blank(b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => sameValue(value, b[i]));
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ao), ...Object.keys(bo)]);
  return [...keys].every((key) => sameValue(ao[key], bo[key]));
}

const AUTOMATIC_FIELDS = new Set(['id', 'timestamp', 'createdBy', 'updatedBy']);

// Names of the fields in `changes` whose value differs from the record before (never the values themselves)
export function changedFields(before: Record<string, unknown> | undefined, changes: Record<string, unknown>): string[] {
  return Object.keys(changes).filter(
    (key) =>
      changes[key] !== undefined && // Not saved (Firestore ignores undefined)
      !AUTOMATIC_FIELDS.has(key) &&
      !key.startsWith('timestamp.') &&
      !sameValue(before?.[key], changes[key]),
  );
}

// A status value in words: 'out-for-delivery' → 'Out for delivery'
export const statusWords = (status: string) => (status.charAt(0).toUpperCase() + status.slice(1)).replace(/[-_]/g, ' ');

// The name or number a record is known by, for the activity log
export function recordLabel(record: Record<string, unknown> | undefined): string | undefined {
  if (!record) return undefined;
  for (const key of ['code', 'reference', 'name', 'title', 'description']) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  if (typeof record.number === 'number') return String(record.number);
  return undefined;
}

export interface CrudService<T extends BaseRecord> {
  getAll(): Promise<T[]>;
  getOne(id: string): Promise<T>;
  create(data: NewRecord<T>): Promise<T>;
  update(id: string, changes: RecordChanges<T>): Promise<T>;
  remove(id: string): Promise<void>;
}

interface CrudOptions {
  label: string; // Used in error messages, e.g. 'client'
  labelPlural?: string; // Defaults to label + 's'
  sort?: QueryConstraint[]; // e.g. [orderBy('name')]
  // Activity log: added / changed / deleted are logged automatically as "{label} {name}". `describe` gives the
  // name when recordLabel() doesn't find the right one; false for a collection that isn't logged.
  activity?: false | { describe?: (record: Record<string, unknown>) => string | undefined };
}

// Turn Firebase errors into messages that make sense to the person using the app
// An Error that also says why it happened, e.g. 'permission-denied' or 'not-found'
export class AppError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

export const errorCode = (error: unknown) => (error instanceof AppError || error instanceof FirebaseError ? error.code : undefined);

export function friendlyError(action: string, error: unknown): AppError {
  console.error(`Failed to ${action}:`, error);
  if (error instanceof AppError) return error; // Already friendly
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return new AppError(`You don't have permission to ${action}.`, error.code);
      case 'unavailable':
        return new AppError(`Couldn't ${action}. Check your internet connection and try again.`, error.code);
      case 'not-found':
        return new AppError(`Couldn't ${action}. It may have been deleted.`, error.code);
    }
    return new AppError(`Couldn't ${action}: ${error.message}`, error.code);
  }
  const message = error instanceof Error ? error.message : 'Unknown error';
  return new AppError(`Couldn't ${action}: ${message}`);
}

// Standard get/create/update/delete for one Firestore collection.
// A section can override any function when it needs special behaviour:
//   export const clientService = { ...createCrudService<Client>('clients', {...}), create: customCreate };
export function createCrudService<T extends BaseRecord>(
  collectionName: string,
  { label, labelPlural = `${label}s`, sort = [], activity }: CrudOptions,
): CrudService<T> {
  const collectionRef = collection(db, collectionName);
  const logged = activity !== false;
  const describe = (activity && activity.describe) || recordLabel;
  const log = (action: 'create' | 'update' | 'delete', id: string, record?: Record<string, unknown>, fields?: string[]) => {
    if (logged) logActivity({ action, collection: collectionName, recordId: id, type: label, label: describe(record ?? {}), fields });
  };

  const service: CrudService<T> = {
    async getAll() {
      try {
        const snapshot = await getDocs(query(collectionRef, ...sort));
        return snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as T);
      } catch (error) {
        throw friendlyError(`load ${labelPlural}`, error);
      }
    },

    async getOne(id) {
      let snap;
      try {
        snap = await getDoc(doc(collectionRef, id));
      } catch (error) {
        throw friendlyError(`load ${label}`, error);
      }
      if (!snap.exists()) {
        throw new AppError(`This ${label} doesn't exist. It may have been deleted.`, 'not-found');
      }
      return { ...snap.data(), id: snap.id } as T;
    },

    async create(data) {
      try {
        const ref = doc(collectionRef);
        const now = new Date().toISOString();
        const createdBy = await currentUserStamp();
        const record = {
          ...data,
          id: ref.id,
          timestamp: { createdAt: now, updatedAt: now },
          createdBy,
          updatedBy: createdBy,
        } as T;
        await setDoc(ref, record as DocumentData);
        log('create', ref.id, record as Record<string, unknown>);
        return record;
      } catch (error) {
        throw friendlyError(`create ${label}`, error);
      }
    },

    async update(id, changes) {
      try {
        // Read first, so the activity log says which fields really changed (forms send every field)
        const before = logged ? (await getDoc(doc(collectionRef, id))).data() : undefined;
        await updateDoc(doc(collectionRef, id), {
          ...changes,
          ...updatedFields(),
        } as UpdateData<DocumentData>);
        const fields = logged ? changedFields(before, changes as Record<string, unknown>) : [];
        const status = (changes as Record<string, unknown>).status;
        if (fields.includes('status') && typeof status === 'string') {
          // A status move is its own kind of event: "Moved work order WO-0046 to Ready"
          logActivity({ action: 'status', collection: collectionName, recordId: id, type: label, label: describe({ ...before, ...changes }), detail: statusWords(status) });
        } else if (fields.length) log('update', id, { ...before, ...changes }, fields);
      } catch (error) {
        throw friendlyError(`save ${label}`, error);
      }
      return service.getOne(id);
    },

    async remove(id) {
      try {
        const before = logged ? (await getDoc(doc(collectionRef, id))).data() : undefined;
        await deleteDoc(doc(collectionRef, id));
        log('delete', id, before);
      } catch (error) {
        throw friendlyError(`delete ${label}`, error);
      }
    },
  };

  return service;
}

// Records where one field equals a value, e.g. contacts where clientId = 'abc'.
// Sorted by name here rather than in Firestore, so no extra index is needed.
export async function listWhere<T extends BaseRecord & { name?: string }>(
  collectionName: string,
  field: string,
  value: unknown,
  action: string,
): Promise<T[]> {
  try {
    const snapshot = await getDocs(query(collection(db, collectionName), where(field, '==', value)));
    return snapshot.docs
      .map((snap) => ({ ...snap.data(), id: snap.id }) as T)
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
  } catch (error) {
    throw friendlyError(action, error);
  }
}
