import type { CreatedBy, Timestamp } from './shared_interface';
import type { JobType } from './client_interface';

// The kinds of label the app prints. Each has exactly one design (James, 2026-11-18).
//   package     – one per package: client : job / batch / package description
//   stain       – a package with a stain that can't be removed, packed separately
//   intake-bag  – one per bag at intake ("Villa Sol 1/3"), instead of handwritten ones
//   vendor      – on laundry going out to a vendor (outsourcing, Phase 7); added by James, 2026-11-18
//   marketing   – for marketing (James, 2026-11-19): fixed text and a QR code for now; linked to marketing features later
export type LabelKind = 'package' | 'stain' | 'intake-bag' | 'vendor' | 'marketing';

// What a line of the label shows. 'text' is fixed wording typed into the design (e.g. "STAIN CANNOT BE REMOVED").
// 'space' is an empty gap between lines: small 2 mm, medium 4 mm, large 6 mm.
// 'vendor' is the vendor's name (vendor labels).
// 'batch-number' is the batch's code, "B7" / "B7.1"; 'order-and-batch' the work order's and the batch's together,
// "WO-0165-B7.1" (James, 2026-12-07: vendor labels). 'item-count' is how many items are in the batch, "2 items"
// (vendor labels); on a vendor label 'package-count' numbers the labels printed, "1/3".
// 'package-count' numbers the batch's packages, "3/7" (James, 2026-12-01): across the whole batch, so a missing package
// shows.
export type LabelField = 'client-and-job' | 'client' | 'client-job' | 'batch' | 'package' | 'package-count' | 'bag' | 'vendor' | 'work-order' | 'batch-number' | 'order-and-batch' | 'item-count' | 'due-date' | 'text' | 'space';

// 'tiny' for small print like a phone / email footer (James, 2026-11-19)
export type LabelTextSize = 'tiny' | 'small' | 'medium' | 'large';

export type LabelWeight = 'light' | 'regular' | 'bold';

export type LabelColour = 'black' | 'red';

// One line of the label. Text is centred. (Before 2026-11-18 a line had `bold: true/false` instead of a weight;
// lineWeight() reads either.)
export interface LabelLine {
  field: LabelField;
  text?: string; // For 'text' lines
  size: LabelTextSize;
  weight?: LabelWeight;
  colour?: LabelColour;
  italic?: boolean;
  bold?: boolean; // Older designs only
}

// A label design. Stored in 'label-designs'.
//  - Built-in designs: one per kind, the id is the kind ('package'…). They can be edited and reset, not deleted or
//    renamed. Not saved yet = the default from label_functions, so labels work before anyone edits them.
//  - Your own designs (James, 2026-11-18): any number per kind, made new or cloned; renamed, edited and deleted.
// Each kind has one Default design, used when printing unless another of the same kind is picked: the design with
// `isDefault`, else the built-in.
export interface LabelDesign {
  id: string;
  kind: LabelKind;
  name: string; // Built-ins use the kind's name
  description?: string | null; // Notes for the team, e.g. which jobs use this design (James, 2026-12-01)
  // Package and stained designs (James, 2026-12-02): the Client Job types this design is the default for, e.g. Motor
  // Yacht. A job type belongs to one design of each kind at most. Batches of those jobs print with it unless the batch
  // picks another.
  jobTypes?: JobType[] | null;
  builtIn: boolean;
  isDefault?: boolean; // Only set on your own designs; a built-in is the default when none of its kind is
  widthMm: number;
  heightMm: number;
  lines: LabelLine[];
  // An image on the left, this wide, with the lines centred beside it (James, 2026-11-19): a logo or a QR code from
  // Setup (one or neither). Ids kept as plain fields so a logo or QR code in use can't be deleted.
  logoId?: string | null;
  qrCodeId?: string | null;
  imageWidthMm?: number | null;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
