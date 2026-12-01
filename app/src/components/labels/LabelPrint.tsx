import { createPortal } from 'react-dom';
import type { LabelDesign } from '../../types/label_interface';
import type { LabelData } from '../../functions/label_functions';
import { LabelPreview } from './LabelPreview';
import { labelPageSize } from '../../hooks/useLabelPrint';
import type { LabelPrintOptions } from '../../hooks/useLabelPrint';

// Printing labels. The browser's print dialog prints one page per label, each the size of the label, through the
// printer's driver (Brother QL-810W, 62 × 29 mm die-cut labels). Only the labels are printed: while printing, the app
// is hidden (see .printing-label in index.css) and the page size is set (hooks/useLabelPrint), so invoices keep
// printing on A4.
//
// Working since 2026-11-30 (James): the printer's own preferences needed the label size (62 × 29 mm). With that set,
// labels print as designed: not turned, no outline. The two switches stay on the design page for trying new labels:
// - outline: a thin line 1 mm inside the label's edge, to see at once if the label comes out shifted, cut or turned
// - turned: a page with the label turned a quarter, for a driver that feeds the labels the other way

type PrintDesign = Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines' | 'logoId' | 'qrCodeId' | 'imageWidthMm'>;

export interface PrintLabel {
  design: PrintDesign;
  data: LabelData;
  copies: number;
}

const OUTLINE_INSET_MM = 1;

// A touch shorter than the page, so rounding can never push a label onto an extra page (a blank label)
const PAGE_SLACK_MM = 0.2;

const NO_OPTIONS: LabelPrintOptions = { outline: false, turned: false };

// The labels as they're printed, each copy on its own page. Rendered straight into <body>, outside the app, and only
// shown when printing. All labels in one print share a page size (one print = one label size).
export function LabelPrintSheet({ labels, options = NO_OPTIONS }: { labels: PrintLabel[]; options?: LabelPrintOptions }) {
  const pages = labels.flatMap((label) => Array.from({ length: Math.max(1, label.copies) }, () => label));
  return createPortal(
    <div className="label-print-root">
      {pages.map((label, index) => {
        const page = labelPageSize(label.design, options.turned);
        return (
          <div key={index} className="label-print-page" style={{ width: `${page.widthMm}mm`, height: `${page.heightMm - PAGE_SLACK_MM}mm` }}>
            <div
              style={{
                position: 'relative',
                width: `${label.design.widthMm}mm`,
                height: `${label.design.heightMm}mm`,
                // Turned: the label's top edge runs down the page's right-hand side
                transform: options.turned ? `translateX(${label.design.heightMm}mm) rotate(90deg)` : undefined,
                transformOrigin: 'top left',
              }}
            >
              <LabelPreview design={label.design} data={label.data} print />
              {options.outline && (
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', inset: `${OUTLINE_INSET_MM}mm`, border: '0.3mm solid black', pointerEvents: 'none' }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
