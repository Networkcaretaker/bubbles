import type { LabelDesign } from '../../types/label_interface';
import { FONT_WEIGHT, SPACE_MM, TEXT_COLOUR, TEXT_SIZE_MM, isSpace, labelLineText, lineColour, lineWeight } from '../../functions/label_functions';
import type { LabelData } from '../../functions/label_functions';

interface LabelPreviewProps {
  design: Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines'>;
  data: LabelData;
  pxPerMm?: number; // Scale on screen (4 = an 80 mm label is 320 px wide)
}

// A label drawn to scale from millimetres: white, text centred across and down, one row per line. The print page
// (later) uses the same sizes, so what's shown is what prints. Text that doesn't fit is cut off, as it would be.
export function LabelPreview({ design, data, pxPerMm = 4 }: LabelPreviewProps) {
  const mm = (value: number) => `${value * pxPerMm}px`;
  return (
    <div
      className="flex shrink-0 flex-col justify-center overflow-hidden rounded-sm bg-white text-center shadow-md ring-1 ring-black/20"
      style={{ width: mm(design.widthMm), height: mm(design.heightMm), padding: mm(3) }}
      aria-label="Label preview"
    >
      {design.lines.map((line, index) => {
        if (isSpace(line)) return <div key={index} aria-hidden="true" style={{ height: mm(SPACE_MM[line.size]), flexShrink: 0 }} />;
        const text = labelLineText(line, data);
        return (
          <p
            key={index}
            className="overflow-hidden text-ellipsis whitespace-nowrap"
            style={{
              fontSize: mm(TEXT_SIZE_MM[line.size]),
              lineHeight: 1.3,
              fontWeight: FONT_WEIGHT[lineWeight(line)],
              color: TEXT_COLOUR[lineColour(line)],
              fontStyle: line.italic ? 'italic' : 'normal',
            }}
          >
            {text || ' '}
          </p>
        );
      })}
    </div>
  );
}
