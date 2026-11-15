import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addNote, deleteNote, editNote } from '../services/firebase/notes';

// Add / edit / delete notes on one record. `collectionName` is also the React Query key used by
// createCrudHooks for that collection, so the record and its list refresh after each change.
export function useNotes(collectionName: string, recordId: string) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: [collectionName] });

  const add = useMutation({ mutationFn: (text: string) => addNote(collectionName, recordId, text), onSuccess: refresh });
  const edit = useMutation({
    mutationFn: ({ noteId, text }: { noteId: string; text: string }) => editNote(collectionName, recordId, noteId, text),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (noteId: string) => deleteNote(collectionName, recordId, noteId), onSuccess: refresh });

  return { add, edit, remove };
}
