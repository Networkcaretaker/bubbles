import { useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { IconButton } from '../components/ui/IconButton';

// Which section of a record page is being edited (only one at a time), plus the pencil / cancel button for
// each section's header:
//
//   type EditingSection = 'details' | 'notes';
//   const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();
//   <Section title="Notes" actions={editButton('notes', 'Edit notes')}>
//     {editing === 'notes' ? <NotesForm … /> : …}
export function useSectionEditing<Section extends string>() {
  const [editing, setEditing] = useState<Section | null>(null);

  const editButton = (section: Section, label: string) => (
    <IconButton
      icon={editing === section ? X : Pencil}
      label={editing === section ? 'Cancel' : label}
      active={editing === section}
      onClick={() => setEditing(editing === section ? null : section)}
    />
  );

  return { editing, setEditing, editButton };
}
