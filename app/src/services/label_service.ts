import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, currentUserStamp, friendlyError } from './firebase/crud';
import type { LabelDesign, LabelKind } from '../types/label_interface';
import { DEFAULT_LABEL_DESIGNS, isValidLabelSize, withDefaults } from '../functions/label_functions';

// One design per kind of label, stored in 'label-designs' with the kind as the id. A kind with no saved design
// uses its default, so nothing needs setting up before labels can be made.
const ref = (kind: LabelKind) => doc(db, 'label-designs', kind);

export type LabelDesignChanges = Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines'>;

export const labelService = {
  // All three kinds, saved or default
  async getAll(): Promise<LabelDesign[]> {
    try {
      const snapshot = await getDocs(collection(db, 'label-designs'));
      return withDefaults(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as LabelDesign));
    } catch (error) {
      throw friendlyError('load the label designs', error);
    }
  },

  async getOne(kind: LabelKind): Promise<LabelDesign> {
    if (!DEFAULT_LABEL_DESIGNS[kind]) throw new AppError('There’s no such kind of label.', 'not-found');
    try {
      const snap = await getDoc(ref(kind));
      return snap.exists() ? ({ ...snap.data(), id: snap.id } as LabelDesign) : { ...DEFAULT_LABEL_DESIGNS[kind] };
    } catch (error) {
      throw friendlyError('load the label design', error);
    }
  },

  // Saves the size and lines (the first save creates the record)
  async save(kind: LabelKind, changes: LabelDesignChanges): Promise<LabelDesign> {
    if (!isValidLabelSize(changes.widthMm) || !isValidLabelSize(changes.heightMm)) {
      throw new AppError('The label size must be between 20 and 200 mm each way.', 'invalid');
    }
    if (changes.lines.length === 0) throw new AppError('A label needs at least one line.', 'invalid');
    if (changes.lines.some((line) => line.field === 'text' && !line.text?.trim())) throw new AppError('Type the wording for each fixed text line.', 'invalid');
    try {
      const existing = await getDoc(ref(kind));
      const now = new Date().toISOString();
      const lines = changes.lines.map((line) => (line.field === 'text' ? { ...line, text: line.text?.trim() ?? '' } : { field: line.field, size: line.size, bold: line.bold }));
      const record: LabelDesign = {
        id: kind,
        kind,
        widthMm: changes.widthMm,
        heightMm: changes.heightMm,
        lines,
        timestamp: { createdAt: (existing.data()?.timestamp?.createdAt as string) ?? now, updatedAt: now },
        createdBy: (existing.data()?.createdBy as LabelDesign['createdBy']) ?? (await currentUserStamp()),
      };
      await setDoc(ref(kind), record);
      return record;
    } catch (error) {
      throw friendlyError('save the label design', error);
    }
  },

  // Back to the default design
  async reset(kind: LabelKind): Promise<void> {
    try {
      await deleteDoc(ref(kind));
    } catch (error) {
      throw friendlyError('reset the label design', error);
    }
  },
};
