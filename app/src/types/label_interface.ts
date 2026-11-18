import type { CreatedBy, Timestamp } from './shared_interface';

// The kinds of label the app prints. Each has exactly one design (James, 2026-11-18).
//   package     – one per package: client : job / batch / package description
//   stain       – a package with a stain that can't be removed, packed separately
//   intake-bag  – one per bag at intake ("Villa Sol 1/3"), instead of handwritten ones
export type LabelKind = 'package' | 'stain' | 'intake-bag';

// What a line of the label shows. 'text' is fixed wording typed into the design (e.g. "STAIN CANNOT BE REMOVED").
export type LabelField = 'client-and-job' | 'client' | 'client-job' | 'batch' | 'package' | 'bag' | 'work-order' | 'due-date' | 'text';

export type LabelTextSize = 'small' | 'medium' | 'large';

export interface LabelLine {
  field: LabelField;
  text?: string; // For 'text' lines
  size: LabelTextSize;
  bold: boolean;
}

// How one kind of label looks. Stored in 'label-designs' with the kind as its id; a kind with no saved design uses
// the default from label_functions, so labels work before anyone edits them.
export interface LabelDesign {
  id: LabelKind;
  kind: LabelKind;
  widthMm: number;
  heightMm: number;
  lines: LabelLine[];
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}
