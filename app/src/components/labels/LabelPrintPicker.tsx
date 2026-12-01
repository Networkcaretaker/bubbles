import { useEffect, useState } from 'react';
import { CircleCheck, Circle, Printer } from 'lucide-react';
import { Button } from '../ui/Button';
import { LabelPreview } from './LabelPreview';
import { LabelPrintSheet } from './LabelPrint';
import { labelPageSize, useLabelPrint } from '../../hooks/useLabelPrint';
import { plural } from '../../functions/shared_functions';
import type { LabelToPrint } from '../../functions/package_functions';
import { toast } from '../../stores/toastStore';

// Labels to print, each shown once to scale with its caption and copies ("× 2 labels"). Tap labels to select them,
// then Print selected, or Print all. Copies are printed too (a package line × 3 prints 3 labels).
// The print sheet only exists while printing, so several pickers on one page never print each other's labels.
// Numbered package labels ("3/7") add a note: the numbers count the whole batch, so adding a package changes them.
export function LabelPrintPicker({ labels, pxPerMm = 2.5 }: { labels: LabelToPrint[]; pxPerMm?: number }) {
  const print = useLabelPrint();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [job, setJob] = useState<LabelToPrint[] | null>(null);

  // Labels that are gone (e.g. a package line removed) drop out of the selection
  const chosen = labels.filter((label) => selected.has(label.key));
  const numbered = labels.some((label) => label.data.packageCount);
  const count = (list: LabelToPrint[]) => list.reduce((total, label) => total + Math.max(1, label.copies), 0);

  // Open the print dialog once the sheet with these labels is on the page
  useEffect(() => {
    if (!job || job.length === 0) return;
    print(labelPageSize(job[0].design, false), () => setJob(null));
  }, [job, print]);

  const start = (list: LabelToPrint[]) => {
    if (list.length === 0) return;
    // One print = one page size: a design of another size has to be printed on its own
    const sizes = new Set(list.map((label) => `${label.design.widthMm}×${label.design.heightMm}`));
    if (sizes.size > 1) {
      toast.error('These labels have different sizes. Select the labels of one size and print those, then the others.');
      return;
    }
    setJob(list);
  };

  const toggle = (key: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (labels.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button icon={Printer} onClick={() => start(labels)} disabled={Boolean(job)}>
          Print all ({count(labels)})
        </Button>
        <Button variant="secondary" icon={Printer} onClick={() => start(chosen)} disabled={chosen.length === 0 || Boolean(job)}>
          Print selected{chosen.length ? ` (${count(chosen)})` : ''}
        </Button>
        {chosen.length > 0 ? (
          <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-accent-300 hover:text-white">
            Clear selection
          </button>
        ) : (
          <span className="text-xs text-muted-300">Tap labels to select them</span>
        )}
      </div>

      {numbered && (
        <p className="text-xs text-muted-300">Packages are numbered across their batch (1/7…). Added a package after printing? Print the batch’s labels again.</p>
      )}

      <div className="overflow-x-auto pb-1">
        <div className="flex flex-wrap gap-3">
          {labels.map((label) => {
            const isSelected = selected.has(label.key);
            const Mark = isSelected ? CircleCheck : Circle;
            return (
              <button
                key={label.key}
                type="button"
                onClick={() => toggle(label.key)}
                aria-pressed={isSelected}
                className={`space-y-1 rounded-lg p-1.5 text-left transition-colors ${
                  isSelected ? 'bg-accent-600/40 ring-2 ring-accent-300' : 'ring-1 ring-transparent hover:ring-accent-500/60'
                }`}
              >
                <LabelPreview design={label.design} data={label.data} pxPerMm={pxPerMm} />
                <span className="flex items-start gap-1.5 text-xs text-accent-100">
                  <Mark className={`mt-px h-4 w-4 shrink-0 ${isSelected ? 'text-accent-300' : 'text-muted-400'}`} />
                  <span>
                    {label.caption}
                    {label.copies > 1 && <span className="text-muted-300"> · {plural(label.copies, 'label')}</span>}
                    <span className="block text-muted-300">{label.design.name}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {job && <LabelPrintSheet labels={job} />}
    </div>
  );
}
