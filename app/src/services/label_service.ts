import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, changedFields, currentUserStamp, friendlyError } from './firebase/crud';
import { logRecord } from './activity_service';
import { logoService, qrCodeService } from './label_image_service';
import type { LabelDesign, LabelKind, LabelLine } from '../types/label_interface';
import {
  DEFAULT_LABEL_DESIGNS,
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  STARTER_LINE,
  allDesigns,
  imageFits,
  isBuiltInId,
  isValidLabelSize,
  labelImageFields,
  labelImageOf,
  labelKindLabel,
  lineColour,
  lineWeight,
  maxImageWidthMm,
  usesJobTypes,
} from '../functions/label_functions';

// Label designs in 'label-designs'. Built-ins have the kind as their id (a built-in not saved yet = its default);
// your own designs have their own ids. See LabelDesign.
const ref = (id: string) => doc(db, 'label-designs', id);

export type LabelDesignChanges = Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines'> &
  Partial<Pick<LabelDesign, 'logoId' | 'qrCodeId' | 'imageWidthMm' | 'description' | 'jobTypes'>> & { name?: string };

const notFound = () => new AppError('This label design doesn’t exist. It may have been deleted.', 'not-found');

// Lines in the current shape: weight, colour and italic (an older bold true/false becomes a weight); spaces keep
// only their size
function cleanLines(lines: LabelLine[]): LabelLine[] {
  return lines.map((line) =>
    line.field === 'space'
      ? { field: 'space', size: line.size }
      : {
          field: line.field,
          size: line.size,
          weight: lineWeight(line),
          colour: lineColour(line),
          italic: Boolean(line.italic),
          ...(line.field === 'text' ? { text: line.text?.trim() ?? '' } : {}),
        },
  );
}

// The image fields to store (width to 0.1 mm), after checking the logo or QR code exists and fits the label's height
async function checkedImage(changes: LabelDesignChanges) {
  const image = labelImageOf(changes);
  if (!image) return labelImageFields(null);
  const record = image.source === 'logo' ? await logoService.getOne(image.id) : await qrCodeService.getOne(image.id);
  const aspect = record.image.heightPx / record.image.widthPx;
  if (!imageFits(image.widthMm, aspect, changes.heightMm)) {
    throw new AppError(`The image is too tall for the label: make it ${maxImageWidthMm(aspect, changes.heightMm)} mm wide or less.`, 'invalid');
  }
  return labelImageFields({ ...image, widthMm: Math.round(image.widthMm * 10) / 10 });
}

function validate(changes: LabelDesignChanges, builtIn: boolean) {
  if (!isValidLabelSize(changes.widthMm) || !isValidLabelSize(changes.heightMm)) {
    throw new AppError('The label size must be between 20 and 200 mm each way.', 'invalid');
  }
  if (changes.lines.length === 0 || changes.lines.every((line) => line.field === 'space')) throw new AppError('A label needs at least one line of text.', 'invalid');
  if (changes.lines.some((line) => line.field === 'text' && !line.text?.trim())) throw new AppError('Type the wording for each fixed text line.', 'invalid');
  if (!builtIn && changes.name !== undefined && !changes.name.trim()) throw new AppError('Give the label a name.', 'invalid');
}

export const labelService = {
  // Every design: built-ins first in kind order, each followed by your own of that kind
  async getAll(): Promise<LabelDesign[]> {
    try {
      const snapshot = await getDocs(collection(db, 'label-designs'));
      return allDesigns(snapshot.docs.map((snap) => ({ ...snap.data(), id: snap.id }) as LabelDesign));
    } catch (error) {
      throw friendlyError('load the label designs', error);
    }
  },

  async getOne(id: string): Promise<LabelDesign> {
    let snap;
    try {
      snap = await getDoc(ref(id));
    } catch (error) {
      throw friendlyError('load the label design', error);
    }
    if (isBuiltInId(id)) {
      return snap.exists() ? { ...(snap.data() as LabelDesign), id, kind: id, name: labelKindLabel(id), builtIn: true, isDefault: false } : { ...DEFAULT_LABEL_DESIGNS[id] };
    }
    if (!snap.exists()) throw notFound();
    return { ...(snap.data() as LabelDesign), id, builtIn: false };
  },

  // A new design of your own: from scratch (the kind's main field, at the label size) or a clone (pass size and lines)
  async create(data: { name: string; kind: LabelKind } & Partial<Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines' | 'logoId' | 'qrCodeId' | 'imageWidthMm' | 'description'>>): Promise<LabelDesign> {
    const changes: LabelDesignChanges = {
      name: data.name,
      widthMm: data.widthMm ?? LABEL_WIDTH_MM,
      heightMm: data.heightMm ?? LABEL_HEIGHT_MM,
      lines: data.lines ?? [STARTER_LINE[data.kind]],
      ...labelImageFields(labelImageOf(data)),
    };
    validate(changes, false);
    const image = await checkedImage(changes);
    try {
      const newRef = doc(collection(db, 'label-designs'));
      const now = new Date().toISOString();
      const record: LabelDesign = {
        id: newRef.id,
        kind: data.kind,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        builtIn: false,
        isDefault: false,
        widthMm: changes.widthMm,
        heightMm: changes.heightMm,
        lines: cleanLines(changes.lines),
        ...image,
        timestamp: { createdAt: now, updatedAt: now },
        createdBy: await currentUserStamp(),
      };
      await setDoc(newRef, record);
      logRecord('create', 'label-designs', 'label design', record.id, record.name);
      return record;
    } catch (error) {
      throw friendlyError('create the label design', error);
    }
  },

  // Saves size, lines and description (and the name of your own designs). Description left out = kept.
  // Job types (package and stained designs): left out = kept; any given here are taken off the other designs of the
  // same kind, in one write. A built-in's first save creates its record.
  async save(id: string, changes: LabelDesignChanges): Promise<LabelDesign> {
    const builtIn = isBuiltInId(id);
    validate(changes, builtIn);
    const image = await checkedImage(changes);
    try {
      const existing = await getDoc(ref(id));
      if (!builtIn && !existing.exists()) throw notFound();
      const previous = existing.data() as Partial<LabelDesign> | undefined;
      const now = new Date().toISOString();
      const kind: LabelKind = builtIn ? id : (previous?.kind as LabelKind);
      const record: LabelDesign = {
        id,
        kind,
        name: builtIn ? labelKindLabel(id) : (changes.name?.trim() ?? previous?.name ?? ''),
        description: changes.description !== undefined ? changes.description?.trim() || null : (previous?.description ?? null),
        jobTypes: usesJobTypes(kind) ? [...new Set(changes.jobTypes !== undefined ? (changes.jobTypes ?? []) : (previous?.jobTypes ?? []))] : null,
        builtIn,
        isDefault: builtIn ? false : Boolean(previous?.isDefault),
        widthMm: changes.widthMm,
        heightMm: changes.heightMm,
        lines: cleanLines(changes.lines),
        ...image,
        timestamp: { createdAt: previous?.timestamp?.createdAt ?? now, updatedAt: now },
        createdBy: previous?.createdBy ?? (await currentUserStamp()),
        updatedBy: await currentUserStamp(),
      };
      const write = writeBatch(db);
      write.set(ref(id), record);
      // A job type belongs to one design of each kind: take this design's off the others
      const taken = record.jobTypes ?? [];
      if (taken.length) {
        const snapshot = await getDocs(collection(db, 'label-designs'));
        for (const snap of snapshot.docs) {
          const other = snap.data() as LabelDesign;
          if (snap.id === id || other.kind !== kind || !other.jobTypes?.some((jobType) => taken.includes(jobType))) continue;
          write.update(snap.ref, { jobTypes: other.jobTypes.filter((jobType) => !taken.includes(jobType)) });
        }
      }
      await write.commit();
      const fields = changedFields(previous, { name: record.name, description: record.description, jobTypes: record.jobTypes, widthMm: record.widthMm, heightMm: record.heightMm, lines: record.lines, ...image });
      if (fields.length || !previous) logRecord('update', 'label-designs', 'label design', id, record.name, { fields: fields.length ? fields : undefined });
      return record;
    } catch (error) {
      throw friendlyError('save the label design', error);
    }
  },

  // A built-in back to its default
  async reset(id: string): Promise<void> {
    if (!isBuiltInId(id)) throw new AppError('Only built-in designs can be reset.', 'invalid');
    try {
      await deleteDoc(ref(id));
    } catch (error) {
      throw friendlyError('reset the label design', error);
    }
    logRecord('other', 'label-designs', 'label design', id, labelKindLabel(id), { detail: 'Reset' });
  },

  // Your own designs only, and not while it's its kind's default
  async remove(id: string): Promise<void> {
    if (isBuiltInId(id)) throw new AppError('Built-in designs can’t be deleted. Reset it instead.', 'invalid');
    const design = await labelService.getOne(id);
    if (design.isDefault) throw new AppError(`${design.name} is the default ${labelKindLabel(design.kind).toLowerCase()}. Make another the default first.`, 'in-use');
    try {
      await deleteDoc(ref(id));
    } catch (error) {
      throw friendlyError('delete the label design', error);
    }
    logRecord('delete', 'label-designs', 'label design', id, design.name);
  },

  // Makes this the default for its kind (one write: every other design of the kind stops being default)
  async setDefault(id: string): Promise<void> {
    const design = await labelService.getOne(id);
    try {
      const snapshot = await getDocs(collection(db, 'label-designs'));
      const write = writeBatch(db);
      for (const snap of snapshot.docs) {
        const data = snap.data() as LabelDesign;
        if (isBuiltInId(snap.id) || data.kind !== design.kind) continue;
        const shouldBe = snap.id === id; // A built-in becomes default by none of its own being default
        if (Boolean(data.isDefault) !== shouldBe) write.update(snap.ref, { isDefault: shouldBe });
      }
      await write.commit();
    } catch (error) {
      throw friendlyError('change the default label', error);
    }
    logRecord('other', 'label-designs', 'label design', id, design.name, { detail: 'Made default' });
  },
};
