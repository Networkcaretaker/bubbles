import type { CreatedBy } from './shared_interface';

// One note on a record. Records keep a list of these (`notes: Note[]`), so two people never overwrite each other.
// Added, edited and deleted one at a time by services/firebase/notes.ts.
export interface Note {
  id: string;
  text: string;
  createdBy: CreatedBy;
  createdAt: string;
  updatedBy?: CreatedBy;
  updatedAt?: string;
}
