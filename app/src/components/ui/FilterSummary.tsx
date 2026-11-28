import { X } from 'lucide-react';

interface FilterSummaryProps {
  parts: string[]; // The applied filters in words, e.g. ['First Impressions', 'Residential', 'Active']
  onOpen: () => void; // Tapping the summary opens the filter panel
  onClear: () => void;
}

// The applied filters, shown under the page title: "First Impressions · Residential · Active  ×"
// The × is desktop only; on a phone the filters are cleared from the filter panel.
export function FilterSummary({ parts, onOpen, onClear }: FilterSummaryProps) {
  if (parts.length === 0) return null;
  const text = parts.join(' · ');
  return (
    <div className="flex min-w-0 items-center gap-1 text-xs font-normal leading-tight text-muted-300">
      <button type="button" onClick={onOpen} title={`Filtered: ${text}`} className="truncate hover:text-accent-300">
        {text}
      </button>
      <button
        type="button"
        onClick={onClear}
        title="Clear filters"
        aria-label="Clear filters"
        className="hidden shrink-0 rounded p-0.5 hover:bg-accent-800/50 hover:text-accent-300 md:block"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
