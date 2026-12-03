import type { Note } from '../types/note_interface';
import type { CreatedBy, Timestamp } from '../types/shared_interface';
import type { UserRole } from '../types/user_interface';

// Roles that can edit or delete anyone's note (everyone else only their own)
export const NOTE_EDITOR_ROLES: UserRole[] = ['owner', 'developer', 'manager'];

export const canChangeNote = (note: Pick<Note, 'createdBy'>, user?: { id: string; role?: UserRole }) =>
  Boolean(user && (note.createdBy?.uid === user.id || (user.role && NOTE_EDITOR_ROLES.includes(user.role))));

// A record's notes as a list. Records saved before notes became a list have a plain text instead: that
// becomes one note, credited to whoever created the record.
export function asNoteList(value: unknown, record?: { createdBy?: CreatedBy; timestamp?: Timestamp }): Note[] {
  if (Array.isArray(value)) return value as Note[];
  if (typeof value === 'string' && value.trim()) {
    return [
      {
        id: 'converted',
        text: value.trim(),
        createdBy: record?.createdBy ?? { uid: '', name: 'Unknown' },
        createdAt: record?.timestamp?.updatedAt ?? record?.timestamp?.createdAt ?? new Date(0).toISOString(),
      },
    ];
  }
  return [];
}

// Newest first, for showing
export const newestFirst = (notes: Note[]) => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// The most recent note's text, for list cards ('' when there are none)
export const latestNoteText = (value: unknown) => newestFirst(asNoteList(value))[0]?.text ?? '';

// All note texts, for searching
export const notesText = (value: unknown) => asNoteList(value).map((note) => note.text).join(' ');
