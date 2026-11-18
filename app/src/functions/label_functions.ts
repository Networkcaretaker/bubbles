import type { LabelColour, LabelDesign, LabelField, LabelKind, LabelLine, LabelTextSize, LabelWeight } from '../types/label_interface';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Kinds ----------

export const LABEL_KIND_OPTIONS: (Option<LabelKind> & { description: string })[] = [
  { value: 'package', label: 'Package label', description: 'One per package when a batch is packed' },
  { value: 'stain', label: 'Stain can’t be removed', description: 'For an item packed on its own because a stain couldn’t be removed' },
  { value: 'intake-bag', label: 'Intake bag label', description: 'One per bag when laundry arrives, e.g. "Villa Sol 1/3"' },
  { value: 'vendor', label: 'Vendor label', description: 'On laundry going out to a vendor (outsourcing)' },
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
  { value: 'vendor', label: 'Vendor' },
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
  vendor: ['client-and-job', 'client', 'client-job', 'batch', 'vendor', 'work-order', 'due-date', 'text'],
};

export const LABEL_TEXT_SIZE_OPTIONS: Option<LabelTextSize>[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

// Text height in mm for each size (the preview and, later, the print page use the same)
export const TEXT_SIZE_MM: Record<LabelTextSize, number> = { small: 3, medium: 4, large: 6 };

// A space block's height in mm for each size
export const SPACE_MM: Record<LabelTextSize, number> = { small: 2, medium: 4, large: 6 };

export const SPACE_SIZE_OPTIONS: Option<LabelTextSize>[] = [
  { value: 'small', label: 'Small (2 mm)' },
  { value: 'medium', label: 'Medium (4 mm)' },
  { value: 'large', label: 'Large (6 mm)' },
];

export const isSpace = (entry: Pick<LabelLine, 'field'>) => entry.field === 'space';

// How much height one line takes: a space its own height; text its size plus a little line spacing
export const lineHeightMm = (entry: LabelLine) => (isSpace(entry) ? SPACE_MM[entry.size] : TEXT_SIZE_MM[entry.size] * 1.3);

export const LABEL_WEIGHT_OPTIONS: Option<LabelWeight>[] = [
  { value: 'light', label: 'Light' },
  { value: 'regular', label: 'Regular' },
  { value: 'bold', label: 'Bold' },
];

export const LABEL_COLOUR_OPTIONS: Option<LabelColour>[] = [
  { value: 'black', label: 'Black' },
  { value: 'red', label: 'Red' },
];

export const FONT_WEIGHT: Record<LabelWeight, number> = { light: 300, regular: 400, bold: 700 };
export const TEXT_COLOUR: Record<LabelColour, string> = { black: '#000000', red: '#c00000' };

// A line's weight and colour, for designs saved before weights (bold true/false) and colours existed
export const lineWeight = (entry: LabelLine): LabelWeight => entry.weight ?? (entry.bold ? 'bold' : 'regular');
export const lineColour = (entry: LabelLine): LabelColour => entry.colour ?? 'black';

// ---------- Defaults: what each kind looks like until someone edits it ----------

const line = (field: LabelField, size: LabelTextSize, weight: LabelWeight = 'regular', colour: LabelColour = 'black', text?: string): LabelLine =>
  text ? { field, size, weight, colour, text } : { field, size, weight, colour };

// 80 × 40 mm for now (exact size and printer to be confirmed). James, 2026-11-18: client (small bold), client job
// (medium bold), batch (medium light), package (large bold), and on the stain label the warning (medium bold red).
const PACKAGE_LINES: LabelLine[] = [line('client', 'small', 'bold'), line('client-job', 'medium', 'bold'), line('batch', 'medium', 'light'), line('package', 'large', 'bold')];

const builtIn = (kind: LabelKind, lines: LabelLine[]): Omit<LabelDesign, 'timestamp' | 'createdBy'> => ({
  id: kind,
  kind,
  name: labelKindLabel(kind),
  builtIn: true,
  widthMm: 80,
  heightMm: 40,
  lines,
});

// The built-in designs as they are until someone edits them
export const DEFAULT_LABEL_DESIGNS: Record<LabelKind, Omit<LabelDesign, 'timestamp' | 'createdBy'>> = {
  package: builtIn('package', PACKAGE_LINES),
  stain: builtIn('stain', [...PACKAGE_LINES, line('text', 'medium', 'bold', 'red', 'STAIN CANNOT BE REMOVED')]),
  'intake-bag': builtIn('intake-bag', [line('client', 'small', 'bold'), line('client-job', 'medium', 'bold'), line('bag', 'large', 'bold'), line('work-order', 'small', 'light')]),
  // Who it's from (our laundry) and the work order, as James's first vendor design
  vendor: builtIn('vendor', [line('text', 'large', 'bold', 'black', 'LAVAFAST'), line('work-order', 'large')]),
};

export const isBuiltInId = (id: string): id is LabelKind => LABEL_KIND_OPTIONS.some((option) => option.value === id);

// A new label starts simple: the kind's main field, large and bold, at the usual size
export const STARTER_LINE: Record<LabelKind, LabelLine> = {
  package: line('package', 'large', 'bold'),
  stain: line('text', 'medium', 'bold', 'red', 'STAIN CANNOT BE REMOVED'),
  'intake-bag': line('bag', 'large', 'bold'),
  vendor: line('vendor', 'large', 'bold'),
};

// Every design: the built-ins (saved, or their defaults) first in kind order, each followed by your own designs of
// that kind by name
export function allDesigns(saved: LabelDesign[]): LabelDesign[] {
  return LABEL_KIND_OPTIONS.flatMap((option) => {
    const savedBuiltIn = saved.find((design) => design.id === option.value);
    const builtInDesign: LabelDesign = savedBuiltIn
      ? { ...savedBuiltIn, kind: option.value, name: labelKindLabel(option.value), builtIn: true, isDefault: false }
      : { ...DEFAULT_LABEL_DESIGNS[option.value] };
    const own = saved
      .filter((design) => design.kind === option.value && !isBuiltInId(design.id))
      .map((design) => ({ ...design, builtIn: false }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [builtInDesign, ...own];
  });
}

// The kind's Default design (used when printing unless another is picked): your own marked default, else the built-in
export function defaultDesignFor(kind: LabelKind, designs: LabelDesign[]): LabelDesign | undefined {
  return designs.find((design) => design.kind === kind && !design.builtIn && design.isDefault) ?? designs.find((design) => design.id === kind);
}

export const isDefaultDesign = (design: LabelDesign, designs: LabelDesign[]) => defaultDesignFor(design.kind, designs)?.id === design.id;

// ---------- What goes on a label ----------

// The data one label is printed from. Missing values print as nothing.
export interface LabelData {
  client?: string;
  clientJob?: string;
  batch?: string;
  package?: string;
  bag?: string; // "Villa Sol 1/3"
  vendor?: string; // The vendor's name (vendor labels)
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
  vendor: 'CleanCo Dry Cleaners',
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
    case 'vendor':
      return data.vendor ?? '';
    case 'work-order':
      return data.workOrder ?? '';
    case 'due-date':
      return data.dueDate ? `Due ${data.dueDate}` : '';
    case 'text':
      return entry.text ?? '';
    case 'space':
      return '';
  }
}

// Roughly how much height the lines need (text height + a little spacing), to warn when they won't fit
export const linesHeightMm = (lines: LabelLine[]) => lines.reduce((total, entry) => total + lineHeightMm(entry), 0);

// Sensible label sizes: 20–200 mm each way
export const isValidLabelSize = (mm: number | null) => mm !== null && mm >= 20 && mm <= 200;
