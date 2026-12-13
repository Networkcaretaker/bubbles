import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { auth, db } from './config';
import { AppError, currentUserStamp, friendlyError, recordLabel, updatedFields } from './crud';
import { logRecord } from '../activity_service';

// What each collection's records are called, for the activity log ("Added a note to vendor Eroski")
const RECORD_TYPES: Record<string, string> = {
  clients: 'client',
  'client-jobs': 'client job',
  contacts: 'contact',
  vendors: 'vendor',
  suppliers: 'supplier',
  equipment: 'equipment',
  machines: 'machine',
  products: 'product',
  'wash-programs': 'wash recipe',
  'delivery-zones': 'delivery zone',
  'item-sets': 'item set',
  'batch-sets': 'batch set',
  batches: 'batch',
  'work-orders': 'work order',
};
import type { Note } from '../../types/note_interface';
import type { UserRole } from '../../types/user_interface';
import { asNoteList, canChangeNote } from '../../functions/note_functions';

// Notes live in a `notes` list on the record (clients, vendors, equipment…). Every change runs in a transaction:
// read the list, change one note, write it back. If two people save at the same moment, Firestore reruns the
// second change on top of the first, so nobody overwrites anyone else's note.

const newId = () => crypto.randomUUID();

async function currentRole(): Promise<UserRole | undefined> {
  const uid = auth.currentUser?.uid;
  if (!uid) return undefined;
  return (await getDoc(doc(db, 'users', uid))).data()?.role as UserRole | undefined;
}

// Reads the record, lets `change` return the new list, and saves it, all in one transaction
async function changeNotes(collectionName: string, recordId: string, action: string, change: (notes: Note[]) => Note[], logAs: string) {
  try {
    const record = await runTransaction(db, async (transaction) => {
      const ref = doc(db, collectionName, recordId);
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new AppError('This record no longer exists. It may have been deleted.', 'not-found');
      const record = snap.data();
      const notes = asNoteList(record.notes, record); // Converts an old plain-text note on the way
      transaction.update(ref, { notes: change(notes), ...updatedFields() });
      return record;
    });
    const type = RECORD_TYPES[collectionName] ?? 'record';
    const label =
      collectionName === 'work-orders' && typeof record.number === 'number'
        ? `WO-${String(record.number).padStart(4, '0')}`
        : collectionName === 'batches' && typeof record.number === 'number'
          ? `B${record.number}${record.subNumber ? `.${record.subNumber}` : ''} ${record.name ?? ''}`.trim()
          : recordLabel(record);
    logRecord('other', collectionName, type, recordId, label, { detail: logAs });
  } catch (error) {
    throw friendlyError(action, error);
  }
}

// Throws unless the signed-in person wrote the note or is a manager/owner
async function assertCanChange(note: Note | undefined) {
  if (!note) throw new AppError('That note no longer exists. Someone may have deleted it.', 'not-found');
  const uid = auth.currentUser?.uid ?? '';
  if (!canChangeNote(note, { id: uid, role: await currentRole() })) {
    throw new AppError('Only the person who wrote this note, or a manager, can change it.', 'permission-denied');
  }
}

export async function addNote(collectionName: string, recordId: string, text: string): Promise<void> {
  const createdBy = await currentUserStamp();
  if (!createdBy) throw new AppError('Sign in to add a note.', 'permission-denied');
  const note: Note = { id: newId(), text: text.trim(), createdBy, createdAt: new Date().toISOString() };
  await changeNotes(collectionName, recordId, 'add the note', (notes) => [...notes, note], 'Added a note to');
}

// Checked before the transaction: a note's author never changes, so the answer can't change in between
async function assertCanChangeById(collectionName: string, recordId: string, noteId: string) {
  let record;
  try {
    record = (await getDoc(doc(db, collectionName, recordId))).data();
  } catch (error) {
    throw friendlyError('load the note', error);
  }
  await assertCanChange(asNoteList(record?.notes, record).find((note) => note.id === noteId));
}

export async function editNote(collectionName: string, recordId: string, noteId: string, text: string): Promise<void> {
  await assertCanChangeById(collectionName, recordId, noteId);
  const updatedBy = await currentUserStamp();
  await changeNotes(collectionName, recordId, 'save the note', (notes) => {
    if (!notes.some((note) => note.id === noteId)) {
      throw new AppError('That note no longer exists. Someone may have deleted it.', 'not-found');
    }
    return notes.map((note) =>
      note.id === noteId ? { ...note, text: text.trim(), updatedBy, updatedAt: new Date().toISOString() } : note,
    );
  }, 'Changed a note on');
}

export async function deleteNote(collectionName: string, recordId: string, noteId: string): Promise<void> {
  await assertCanChangeById(collectionName, recordId, noteId);
  await changeNotes(collectionName, recordId, 'delete the note', (notes) => notes.filter((note) => note.id !== noteId), 'Deleted a note on');
}
