import { createPortal } from 'react-dom';
import type { LabelDesign } from '../../types/label_interface';
import type { LabelData } from '../../functions/label_functions';
import { LabelPreview } from './LabelPreview';
import { labelPageSize } from '../../hooks/useLabelPrint';
import type { LabelPrintOptions } from '../../hooks/useLabelPrint';

// Printing a label (James, 2026-11-26: tried from the label designs first, not from work orders yet). The browser's
// print dialog prints one page the size of the label through the printer's driver (Brother QL-810W, 62 × 29 mm
// die-cut labels). Only the label is printed: while printing, the app is hidden (see .printing-label in index.css)
// and the page size is set here, so invoices keep printing on A4.
//
// Not tried on the printer yet. Two switches help the first test:
// - outline: a thin line 1 mm inside the label's edge, to see at once if the label comes out shifted, cut or turned
// - turned: a 29 × 62 mm page with the label turned a quarter, for a driver that feeds these labels as 29 mm wide

type PrintDesign = Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines' | 'logoId' | 'qrCodeId' | 'imageWidthMm'>;

const OUTLINE_INSET_MM = 1;

// The label as it's printed. Rendered straight into <body>, outside the app, and only shown when printing.
// Fixed to the top of the page so it never runs onto a second page (a second, blank label).
export function LabelPrintSheet({ design, data, options }: { design: PrintDesign; data: LabelData; options: LabelPrintOptions }) {
  const page = labelPageSize(design, options.turned);
  return createPortal(
    <div className="label-print-root" style={{ width: `${page.widthMm}mm`, height: `${page.heightMm}mm` }}>
      <div
        style={{
          position: 'relative',
          width: `${design.widthMm}mm`,
          height: `${design.heightMm}mm`,
          // Turned: the label's top edge runs down the page's right-hand side
          transform: options.turned ? `translateX(${design.heightMm}mm) rotate(90deg)` : undefined,
          transformOrigin: 'top left',
        }}
      >
        <LabelPreview design={design} data={data} print />
        {options.outline && (
          <div
            aria-hidden="true"
            style={{ position: 'absolute', inset: `${OUTLINE_INSET_MM}mm`, border: '0.3mm solid black', pointerEvents: 'none' }}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
