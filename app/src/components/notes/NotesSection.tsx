import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Section } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { Field, FormActions, Textarea } from '../ui/Form';
import type { Note } from '../../types/note_interface';
import type { CreatedBy, Timestamp } from '../../types/shared_interface';
import { asNoteList, canChangeNote, newestFirst } from '../../functions/note_functions';
import { formatDate } from '../../functions/shared_functions';
import { useNotes } from '../../hooks/useNotes';
import { useCurrentUser } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

interface NotesSectionProps {
  collection: string; // Firestore collection, e.g. 'vendors'
  record: { id: string; notes?: unknown; createdBy?: CreatedBy; timestamp?: Timestamp };
  placeholder?: string;
}

// Text box with Cancel / Save, for adding or editing one note
function NoteForm({ initial = '', placeholder, submitLabel, submitting, onSubmit, onCancel }: {
  initial?: string;
  placeholder?: string;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (text: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) {
      setError('Write something first, or cancel');
      return;
    }
    await onSubmit(text);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2">
      <Field label="Note" error={error}>
        <Textarea placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={Boolean(error)} autoFocus />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// A record page's Notes section: newest first, anyone can add, the author (or a manager/owner) can edit or delete
export function NotesSection({ collection, record, placeholder }: NotesSectionProps) {
  const { data: user } = useCurrentUser();
  const { add, edit, remove } = useNotes(collection, record.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const notes = newestFirst(asNoteList(record.notes, record));

  const handleAdd = async (text: string) => {
    try {
      await add.mutateAsync(text);
    } catch {
      return; // The error message is shown automatically; keep the text
    }
    toast.success('Note added');
    setAdding(false);
  };

  const handleEdit = async (noteId: string, text: string) => {
    try {
      await edit.mutateAsync({ noteId, text });
    } catch {
      return;
    }
    toast.success('Note saved');
    setEditingId(null);
  };

  const handleDelete = async (note: Note) => {
    const confirmed = await confirmDialog({
      title: 'Delete this note?',
      message: 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(note.id);
    } catch {
      return;
    }
    toast.success('Note deleted');
  };

  return (
    <Section
      title={`Notes${notes.length ? ` (${notes.length})` : ''}`}
      actions={
        <IconButton
          icon={adding ? X : Plus}
          label={adding ? 'Cancel' : 'Add note'}
          active={adding}
          onClick={() => {
            setAdding(!adding);
            setEditingId(null);
          }}
        />
      }
    >
      {adding && (
        <NoteForm placeholder={placeholder} submitLabel="Add note" submitting={add.isPending} onSubmit={handleAdd} onCancel={() => setAdding(false)} />
      )}

      {notes.length === 0 && !adding && <p className="text-muted-300">No notes yet. Use the + to add one.</p>}

      <div className="divide-y divide-accent-500/20">
        {notes.map((note) => (
          <div key={note.id} className="py-2 first:pt-0 last:pb-0">
            {editingId === note.id ? (
              <NoteForm
                initial={note.text}
                submitLabel="Save"
                submitting={edit.isPending}
                onSubmit={(text) => handleEdit(note.id, text)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap break-words">{note.text}</p>
                  <p className="mt-0.5 text-xs text-muted-300">
                    {note.createdBy?.name ?? 'Unknown'} · {formatDate(note.createdAt)}
                    {note.updatedAt && ` · edited${note.updatedBy && note.updatedBy.uid !== note.createdBy?.uid ? ` by ${note.updatedBy.name}` : ''} ${formatDate(note.updatedAt)}`}
                  </p>
                </div>
                {canChangeNote(note, user) && (
                  <div className="flex shrink-0 gap-1">
                    <IconButton
                      icon={Pencil}
                      label="Edit note"
                      onClick={() => {
                        setEditingId(note.id);
                        setAdding(false);
                      }}
                    />
                    <IconButton icon={Trash2} label="Delete note" onClick={() => handleDelete(note)} disabled={remove.isPending} />
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}
