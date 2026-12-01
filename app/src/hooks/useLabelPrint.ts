import { useCallback, useEffect, useRef } from 'react';
import type { LabelDesign } from '../types/label_interface';

// Printing a label: the page size and the print dialog. The label itself is components/labels/LabelPrint.tsx.

export interface LabelPrintOptions {
  outline: boolean;
  turned: boolean;
}

// The page the label prints on: the label's size, or its size turned a quarter
export const labelPageSize = (design: Pick<LabelDesign, 'widthMm' | 'heightMm'>, turned: boolean) =>
  turned ? { widthMm: design.heightMm, heightMm: design.widthMm } : { widthMm: design.widthMm, heightMm: design.heightMm };

const PAGE_STYLE_ID = 'label-print-page';

// print(page size) opens the print dialog for the LabelPrintSheet on screen. onDone runs once printing has finished
// (or the dialog was closed), e.g. to take the sheet away again.
export function useLabelPrint() {
  const cleanup = useRef<(() => void) | null>(null);

  // Leaving the page while the dialog is open still tidies up
  useEffect(() => () => cleanup.current?.(), []);

  const print = useCallback(async (page: { widthMm: number; heightMm: number }, onDone?: () => void) => {
    cleanup.current?.(); // Printing again before the last one tidied up (phones)

    const style = document.createElement('style');
    style.id = PAGE_STYLE_ID;
    // Added last, so it wins over the invoices' A4 page in index.css
    style.textContent = `@page { size: ${page.widthMm}mm ${page.heightMm}mm; margin: 0; }`;
    document.getElementById(PAGE_STYLE_ID)?.remove();
    document.head.appendChild(style);
    document.documentElement.classList.add('printing-label');

    const done = () => {
      window.removeEventListener('afterprint', done);
      style.remove();
      document.documentElement.classList.remove('printing-label');
      cleanup.current = null;
      onDone?.();
    };
    cleanup.current = done;
    window.addEventListener('afterprint', done);

    // Wait for the logo / QR code, so it isn't missing from the label
    const images = [...document.querySelectorAll<HTMLImageElement>('.label-print-root img')];
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));

    window.print();
    // Some browsers (phones) don't send afterprint; the dialog has closed by the time print() returns on desktop
    window.setTimeout(() => cleanup.current === done && done(), 60_000);
  }, []);

  return print;
}
