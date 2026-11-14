import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FormActions, Textarea } from '../ui/Form';

interface NotesFormProps {
  initial: string;
  onSubmit: (notes: string) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  placeholder?: string;
}

// A single notes box with Cancel / Save, for a page's Notes section
export function NotesForm({ initial, onSubmit, onCancel, submitting, placeholder }: NotesFormProps) {
  const [notes, setNotes] = useState(initial);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit(notes.trim());
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Notes">
        <Textarea placeholder={placeholder} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
