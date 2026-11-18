import { LabelPreview } from './LabelPreview';
import { plural } from '../../functions/shared_functions';
import type { LabelToPrint } from '../../functions/package_functions';

// The labels to print, each shown once to scale with its caption and how many copies ("× 2 labels")
export function LabelCards({ labels, pxPerMm = 2.5 }: { labels: LabelToPrint[]; pxPerMm?: number }) {
  if (labels.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {labels.map((label) => (
        <figure key={label.key} className="space-y-1">
          <LabelPreview design={label.design} data={label.data} pxPerMm={pxPerMm} />
          <figcaption className="text-xs text-accent-100">
            {label.caption}
            {label.copies > 1 && <span className="text-muted-300"> · {plural(label.copies, 'label')}</span>}
            <span className="block text-muted-300">{label.design.name}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
