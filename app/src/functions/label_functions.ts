import type { LabelDesign, LabelField, LabelKind, LabelLine, LabelTextSize } from '../types/label_interface';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Kinds ----------

export const LABEL_KIND_OPTIONS: (Option<LabelKind> & { description: string })[] = [
  { value: 'package', label: 'Package label', description: 'One per package when a batch is packed' },
  { value: 'stain', label: 'Stain can’t be removed', description: 'For an item packed on its own because a stain couldn’t be removed' },
  { value: 'intake-bag', label: 'Intake bag label', description: 'One per bag when laundry arrives, e.g. "Villa Sol 1/3"' },
];

export const labelKindLabel = (kind?: LabelKind) => labelFrom(LABEL_KIND_OPTIONS, kind);

// ---------- Lines ----------

export const LABEL_FIELD_OPTIONS: Option<LabelField>[] = [
  { value: 'client-and-job', label: 'Client : Client Job' },
  { value: 'client', label: 'Client' },
  { value: 'client-job', label: 'Client Job' },
  { value: 'batch', label: 'Batch' },
  { value: 'package', label: 'Package description' },
  { value: 'bag', label: 'Bag (Villa Sol 1/3)' },
  { value: 'work-order', label: 'Work order number' },
  { value: 'due-date', label: 'Due date' },
  { value: 'text', label: 'Fixed text' },
];

export const labelFieldLabel = (field?: LabelField) => labelFrom(LABEL_FIELD_OPTIONS, field);

// Which fields make sense on each kind (an intake bag has no batch or package yet)
export const FIELDS_FOR_KIND: Record<LabelKind, LabelField[]> = {
  package: ['client-and-job', 'client', 'client-job', 'batch', 'package', 'work-order', 'due-date', 'text'],
  stain: ['client-and-job', 'client', 'client-job', 'batch', 'package', 'work-order', 'due-date', 'text'],
  'intake-bag': ['client-and-job', 'client', 'client-job', 'bag', 'work-order', 'due-date', 'text'],
};

export const LABEL_TEXT_SIZE_OPTIONS: Option<LabelTextSize>[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

// Text height in mm for each size (the preview and, later, the print page use the same)
export const TEXT_SIZE_MM: Record<LabelTextSize, number> = { small: 3, medium: 4, large: 6 };

// ---------- Defaults: what each kind looks like until someone edits it ----------

const line = (field: LabelField, size: LabelTextSize, bold = false, text?: string): LabelLine => (text ? { field, size, bold, text } : { field, size, bold });

// About 8 cm × 5 cm (exact size and printer to be confirmed)
export const DEFAULT_LABEL_DESIGNS: Record<LabelKind, Omit<LabelDesign, 'timestamp' | 'createdBy'>> = {
  package: { id: 'package', kind: 'package', widthMm: 80, heightMm: 50, lines: [line('client-and-job', 'medium', true), line('batch', 'medium'), line('package', 'large', true)] },
  stain: {
    id: 'stain',
    kind: 'stain',
    widthMm: 80,
    heightMm: 50,
    lines: [line('client-and-job', 'medium', true), line('batch', 'small'), line('package', 'medium'), line('text', 'large', true, 'STAIN CANNOT BE REMOVED')],
  },
  'intake-bag': { id: 'intake-bag', kind: 'intake-bag', widthMm: 80, heightMm: 50, lines: [line('client', 'medium'), line('bag', 'large', true), line('work-order', 'small')] },
};

// Saved designs, with the default standing in for any kind not saved yet, in the order of LABEL_KIND_OPTIONS
export const withDefaults = (saved: LabelDesign[]): LabelDesign[] =>
  LABEL_KIND_OPTIONS.map((option) => saved.find((design) => design.kind === option.value) ?? { ...DEFAULT_LABEL_DESIGNS[option.value] });

// ---------- What goes on a label ----------

// The data one label is printed from. Missing values print as nothing.
export interface LabelData {
  client?: string;
  clientJob?: string;
  batch?: string;
  package?: string;
  bag?: string; // "Villa Sol 1/3"
  workOrder?: string; // "WO-0012"
  dueDate?: string; // Already formatted, e.g. "Fri, 20 Nov 2026"
}

// Example data for previews in Setup
export const SAMPLE_LABEL_DATA: LabelData = {
  client: 'Mallorca Properties',
  clientJob: 'Villa Sol',
  batch: 'Master Bedroom',
  package: 'Superking Set',
  bag: 'Villa Sol 1/3',
  workOrder: 'WO-0012',
  dueDate: 'Fri, 20 Nov 2026',
};

// The text of one line for this data, e.g. "Mallorca Properties: Villa Sol"
export function labelLineText(entry: LabelLine, data: LabelData): string {
  switch (entry.field) {
    case 'client-and-job':
      return [data.client, data.clientJob].filter(Boolean).join(': ');
    case 'client':
      return data.client ?? '';
    case 'client-job':
      return data.clientJob ?? '';
    case 'batch':
      return data.batch ?? '';
    case 'package':
      return data.package ?? '';
    case 'bag':
      return data.bag ?? '';
    case 'work-order':
      return data.workOrder ?? '';
    case 'due-date':
      return data.dueDate ? `Due ${data.dueDate}` : '';
    case 'text':
      return entry.text ?? '';
  }
}

// Roughly how much height the lines need (text height + a little spacing), to warn when they won't fit
export const linesHeightMm = (lines: LabelLine[]) => lines.reduce((total, entry) => total + TEXT_SIZE_MM[entry.size] * 1.3, 0);

// Sensible label sizes: 20–200 mm each way
export const isValidLabelSize = (mm: number | null) => mm !== null && mm >= 20 && mm <= 200;
