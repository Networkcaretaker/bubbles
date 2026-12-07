import type { LabelColour, LabelDesign, LabelField, LabelKind, LabelLine, LabelTextSize, LabelWeight } from '../types/label_interface';
import { labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

// ---------- Kinds ----------

export const LABEL_KIND_OPTIONS: (Option<LabelKind> & { description: string })[] = [
  { value: 'package', label: 'Package label', description: 'One per package when a batch is packed' },
  { value: 'stain', label: 'Stained label', description: 'For an item packed on its own because a stain couldn’t be removed' },
  { value: 'intake-bag', label: 'Intake bag label', description: 'One per bag when laundry arrives, e.g. "Villa Sol 1/3"' },
  { value: 'vendor', label: 'Vendor label', description: 'On laundry going out to a vendor (outsourcing)' },
  { value: 'marketing', label: 'Marketing label', description: 'Our details and a QR code, e.g. to the website (linked to marketing features later)' },
];

export const labelKindLabel = (kind?: LabelKind) => labelFrom(LABEL_KIND_OPTIONS, kind);

// ---------- Lines ----------

export const LABEL_FIELD_OPTIONS: Option<LabelField>[] = [
  { value: 'client-and-job', label: 'Client : Client Job' },
  { value: 'client', label: 'Client' },
  { value: 'client-job', label: 'Client Job' },
  { value: 'batch', label: 'Batch' },
  { value: 'package', label: 'Package description' },
  { value: 'package-count', label: 'Package count (3/7)' },
  { value: 'bag', label: 'Bag (Villa Sol 1/3)' },
  { value: 'vendor', label: 'Vendor' },
  { value: 'work-order', label: 'Work order number' },
  { value: 'batch-number', label: 'Batch number (B7)' },
  { value: 'order-and-batch', label: 'Work order and batch (WO-0165-B7.1)' },
  { value: 'item-count', label: 'Item count (2 items)' },
  { value: 'due-date', label: 'Due date' },
  { value: 'text', label: 'Fixed text' },
];

export const labelFieldLabel = (field?: LabelField) => labelFrom(LABEL_FIELD_OPTIONS, field);

// Which fields make sense on each kind (an intake bag has no batch or package yet)
export const FIELDS_FOR_KIND: Record<LabelKind, LabelField[]> = {
  package: ['client-and-job', 'client', 'client-job', 'batch', 'package', 'package-count', 'work-order', 'due-date', 'text'],
  stain: ['client-and-job', 'client', 'client-job', 'batch', 'package', 'package-count', 'work-order', 'due-date', 'text'],
  'intake-bag': ['client-and-job', 'client', 'client-job', 'bag', 'work-order', 'due-date', 'text'],
  vendor: ['client-and-job', 'client', 'client-job', 'batch', 'batch-number', 'order-and-batch', 'item-count', 'package-count', 'vendor', 'work-order', 'due-date', 'text'],
  // Not tied to an order: fixed text, and the client for labels made for one
  marketing: ['text', 'client-and-job', 'client', 'client-job'],
};

export const LABEL_TEXT_SIZE_OPTIONS: Option<LabelTextSize>[] = [
  { value: 'tiny', label: 'Tiny' },
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

// The printer and labels (James, 2026-11-19): Brother QL-810W, 62 × 29 mm die-cut labels (2.4 × 1.1 in)
export const LABEL_WIDTH_MM = 62;
export const LABEL_HEIGHT_MM = 29;

// Blank edge round the label, in mm (the preview, the "may not fit" check and the print page use the same)
export const LABEL_MARGIN_MM = 2;

// Rounded corners of the die-cut labels, in mm (previews only; the printer doesn't print the edge)
export const LABEL_CORNER_MM = 1.5;

// Text height in mm for each size (the preview and, later, the print page use the same)
export const TEXT_SIZE_MM: Record<LabelTextSize, number> = { tiny: 2.2, small: 3, medium: 4, large: 6 };

// A space block's height in mm for each size (spaces are offered small / medium / large)
export const SPACE_MM: Record<LabelTextSize, number> = { tiny: 1, small: 2, medium: 4, large: 6 };

// ---------- Image on the left (a logo or QR code from Setup) ----------

export type LabelImageSource = 'logo' | 'qr';

export const DEFAULT_IMAGE_WIDTH_MM = 18;
// Space between the image and the text
export const IMAGE_GAP_MM = 2;

// The design's image, if it has one
export function labelImageOf(design: Pick<LabelDesign, 'logoId' | 'qrCodeId' | 'imageWidthMm'>): { source: LabelImageSource; id: string; widthMm: number } | null {
  const widthMm = design.imageWidthMm ?? 0;
  if (!(widthMm > 0)) return null;
  if (design.logoId) return { source: 'logo', id: design.logoId, widthMm };
  if (design.qrCodeId) return { source: 'qr', id: design.qrCodeId, widthMm };
  return null;
}

// The design fields for an image (or none)
export const labelImageFields = (image: { source: LabelImageSource; id: string; widthMm: number } | null) => ({
  logoId: image?.source === 'logo' ? image.id : null,
  qrCodeId: image?.source === 'qr' ? image.id : null,
  imageWidthMm: image ? image.widthMm : null,
});

// Whether an image this wide fits the label's height inside the margin. `aspect` is height ÷ width (1 for a QR code).
export const imageFits = (widthMm: number, aspect: number, heightMm: number) => widthMm * aspect + 2 * LABEL_MARGIN_MM <= heightMm + 0.01;

// The widest an image can be on this label
export const maxImageWidthMm = (aspect: number, heightMm: number) => Math.floor(((heightMm - 2 * LABEL_MARGIN_MM) / aspect) * 10) / 10;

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

// 62 × 29 mm (the QL-810W's labels). James, 2026-11-18: client (small bold), client job (medium bold), batch
// (medium light), package (large bold), and on the stain label the warning (medium bold red; red only prints on
// Brother's black/red roll, to be checked). The stain label has no batch line, so it fits the smaller label.
const PACKAGE_LINES: LabelLine[] = [line('client', 'small', 'bold'), line('client-job', 'medium', 'bold'), line('batch', 'medium', 'light'), line('package', 'large', 'bold')];
const STAIN_LINES: LabelLine[] = [
  line('client', 'small', 'bold'),
  line('client-job', 'medium', 'bold'),
  line('package', 'medium', 'bold'),
  { field: 'space', size: 'small' },
  line('text', 'medium', 'bold', 'red', 'STAIN CANNOT BE REMOVED'),
];

const builtIn = (kind: LabelKind, lines: LabelLine[]): Omit<LabelDesign, 'timestamp' | 'createdBy'> => ({
  id: kind,
  kind,
  name: labelKindLabel(kind),
  builtIn: true,
  widthMm: LABEL_WIDTH_MM,
  heightMm: LABEL_HEIGHT_MM,
  lines,
});

// The built-in designs as they are until someone edits them
export const DEFAULT_LABEL_DESIGNS: Record<LabelKind, Omit<LabelDesign, 'timestamp' | 'createdBy'>> = {
  package: builtIn('package', PACKAGE_LINES),
  stain: builtIn('stain', STAIN_LINES),
  'intake-bag': builtIn('intake-bag', [line('client', 'small', 'bold'), line('client-job', 'medium', 'bold'), line('bag', 'large', 'bold'), line('work-order', 'small', 'light')]),
  // Who it's from (our laundry) and the work order, as James's first vendor design
  vendor: builtIn('vendor', [line('text', 'large', 'bold', 'black', 'LAVAFAST'), line('work-order', 'large')]),
  // Our name and details, like the label in use today. No image by default (logos and QR codes are chosen in the
  // editor); a QR code on the left suits it.
  marketing: builtIn('marketing', [
    line('text', 'large', 'bold', 'black', 'LAVAFAST'),
    line('text', 'small', 'regular', 'black', 'Scan to visit our website'),
    { field: 'space', size: 'small' },
    line('text', 'tiny', 'regular', 'black', 'TEL 646396735'),
    line('text', 'tiny', 'regular', 'black', 'info@lavafast.es'),
  ]),
};

// The kinds a batch can choose a design for, which can also be set per Client Job type (James, 2026-12-02)
export const BATCH_DESIGN_KINDS = ['package', 'stain'] as const satisfies readonly LabelKind[];
export type BatchDesignKind = (typeof BATCH_DESIGN_KINDS)[number];
export const usesJobTypes = (kind: LabelKind): kind is BatchDesignKind => (BATCH_DESIGN_KINDS as readonly LabelKind[]).includes(kind);

export const isBuiltInId = (id: string): id is LabelKind => LABEL_KIND_OPTIONS.some((option) => option.value === id);

// A new label starts simple: the kind's main field, large and bold, at the usual size
export const STARTER_LINE: Record<LabelKind, LabelLine> = {
  package: line('package', 'large', 'bold'),
  stain: line('text', 'medium', 'bold', 'red', 'STAIN CANNOT BE REMOVED'),
  'intake-bag': line('bag', 'large', 'bold'),
  vendor: line('vendor', 'large', 'bold'),
  marketing: line('text', 'large', 'bold', 'black', 'LAVAFAST'),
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
  packageCount?: string; // "3/7": this package's number in its batch, and the batch's total
  bag?: string; // "Villa Sol 1/3"
  vendor?: string; // The vendor's name (vendor labels)
  workOrder?: string; // "WO-0012"
  batchCode?: string; // "B7" / "B7.1" (vendor labels)
  itemCount?: string; // "2 items" (vendor labels)
  dueDate?: string; // Already formatted, e.g. "Fri, 20 Nov 2026"
}

// Example data for previews in Setup
export const SAMPLE_LABEL_DATA: LabelData = {
  client: 'Mallorca Properties',
  clientJob: 'Villa Sol',
  batch: 'Master Bedroom',
  package: 'Superking Set',
  packageCount: '1/2',
  bag: 'Villa Sol 1/3',
  vendor: 'CleanCo Dry Cleaners',
  workOrder: 'WO-0012',
  batchCode: 'B7.1',
  itemCount: '2 items',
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
    case 'package-count':
      return data.packageCount ?? '';
    case 'bag':
      return data.bag ?? '';
    case 'vendor':
      return data.vendor ?? '';
    case 'work-order':
      return data.workOrder ?? '';
    case 'batch-number':
      return data.batchCode ?? '';
    case 'item-count':
      return data.itemCount ?? '';
    case 'order-and-batch':
      return [data.workOrder, data.batchCode].filter(Boolean).join('-');
    case 'due-date':
      return data.dueDate ? `Due ${data.dueDate}` : '';
    case 'text':
      return entry.text ?? '';
    case 'space':
      return '';
  }
}

// Whether a design shows the package count (its labels then differ copy by copy)
export const showsPackageCount = (design: Pick<LabelDesign, 'lines'>) => design.lines.some((entry) => entry.field === 'package-count');

// Roughly how much height the lines need (text height + a little spacing), to warn when they won't fit
export const linesHeightMm = (lines: LabelLine[]) => lines.reduce((total, entry) => total + lineHeightMm(entry), 0);

// Whether the lines fit the label's height, inside the margin top and bottom
export const fitsLabel = (lines: LabelLine[], heightMm: number) => linesHeightMm(lines) + 2 * LABEL_MARGIN_MM <= heightMm + 0.01;

// Sensible label sizes: 20–200 mm each way
export const isValidLabelSize = (mm: number | null) => mm !== null && mm >= 20 && mm <= 200;
