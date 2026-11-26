import type { LabelDesign } from '../../types/label_interface';
import {
  FONT_WEIGHT,
  IMAGE_GAP_MM,
  LABEL_CORNER_MM,
  LABEL_MARGIN_MM,
  SPACE_MM,
  TEXT_COLOUR,
  TEXT_SIZE_MM,
  isSpace,
  labelLineText,
  lineColour,
  lineWeight,
} from '../../functions/label_functions';
import type { LabelData } from '../../functions/label_functions';
import { useLabelImage } from '../../hooks/labelImageHooks';

interface LabelPreviewProps {
  design: Pick<LabelDesign, 'widthMm' | 'heightMm' | 'lines' | 'logoId' | 'qrCodeId' | 'imageWidthMm'>;
  data: LabelData;
  pxPerMm?: number; // Scale on screen (4 = a 62 mm label is 248 px wide)
  print?: boolean; // For printing: real millimetres, no shadow or rounded corners (the printer doesn't print the edge)
}

// A label drawn to scale from millimetres: white, the image (logo or QR code) on the left when the design has one,
// and the text lines centred across and down the rest. The printed label (LabelPrint) uses the same sizes, so what's shown is
// what prints. Images are shown in black and white, as the printer prints them. Text that doesn't fit is cut off.
export function LabelPreview({ design, data, pxPerMm = 4, print = false }: LabelPreviewProps) {
  const mm = (value: number) => (print ? `${value}mm` : `${value * pxPerMm}px`);
  const image = useLabelImage(design);
  return (
    <div
      className={`flex shrink-0 items-center overflow-hidden bg-white text-center ${print ? '' : 'shadow-md ring-1 ring-black/20'}`}
      style={{
        width: mm(design.widthMm),
        height: mm(design.heightMm),
        padding: mm(LABEL_MARGIN_MM),
        gap: image ? mm(IMAGE_GAP_MM) : 0,
        borderRadius: print ? 0 : mm(LABEL_CORNER_MM),
      }}
      aria-label="Label preview"
    >
      {image &&
        (image.choice ? (
          <img src={image.choice.url} alt="" style={{ width: mm(image.widthMm), flexShrink: 0, filter: 'grayscale(1)', imageRendering: image.source === 'qr' ? 'pixelated' : 'auto' }} />
        ) : (
          // Still loading, or the logo / QR code was deleted
          <div
            className="flex shrink-0 items-center justify-center border border-dashed border-black/40 text-black/50"
            style={{ width: mm(image.widthMm), height: mm(image.widthMm), fontSize: mm(2.2) }}
          >
            {image.isLoading ? '' : 'No image'}
          </div>
        ))}
      <div className="flex min-w-0 flex-1 flex-col justify-center self-stretch">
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
    </div>
  );
}
