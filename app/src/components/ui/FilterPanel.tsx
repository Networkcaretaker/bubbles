import type { ReactNode } from 'react';
import { FunnelX } from 'lucide-react';
import { Panel } from './Card';

interface FilterPanelProps {
  onClear: () => void;
  canClear: boolean; // False when nothing is filtered: the clear button is greyed out
  children: ReactNode; // FilterFields holding compact Inputs and Selects
  footer?: ReactNode; // A second row under a line, e.g. a ColumnPicker in table view
}

// A list's search and filter fields. Two columns on a phone; one row on desktop, ending in a clear button.
//   <FilterPanel onClear={filters.clear} canClear={filters.active}>
//     <FilterField label="Search"><Input compact … /></FilterField>
//   </FilterPanel>
export function FilterPanel({ onClear, canClear, children, footer }: FilterPanelProps) {
  return (
    <Panel>
      <div className="grid grid-cols-2 gap-2 md:flex md:items-end">
        {children}
        <button
          type="button"
          onClick={onClear}
          disabled={!canClear}
          title="Clear filters"
          aria-label="Clear filters"
          className="col-span-2 flex items-center justify-center gap-1.5 rounded border border-accent-500 bg-brand-800/70 p-1.5 text-sm text-accent-400 transition-colors hover:border-accent-300 hover:text-accent-200 disabled:cursor-not-allowed disabled:opacity-40 md:shrink-0"
        >
          <FunnelX className="h-4 w-4" />
          {/* Phone: a full-width row, so it says what it does; desktop: icon only, at the end of the row */}
          <span className="leading-4 md:hidden">Clear filters</span>
        </button>
      </div>
      {footer && <div className="mt-2 border-t border-accent-500/40 pt-2">{footer}</div>}
    </Panel>
  );
}

// A small label over a compact control; shares the row equally on desktop.
// wide: takes the full width on a phone (e.g. Search, when the other fields are an even number)
export function FilterField({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block min-w-0 md:flex-1 ${wide ? 'col-span-2 md:col-span-1' : ''}`}>
      <span className="mb-0.5 block text-[11px] font-medium text-accent-400">{label}</span>
      {children}
    </label>
  );
}
