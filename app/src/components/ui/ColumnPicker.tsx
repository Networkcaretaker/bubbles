export interface ColumnChoice {
  key: string;
  label: string;
  shown: boolean;
}

// A row of checkboxes for the table's columns (see hooks/useTableColumns). Goes in the FilterPanel's footer,
// in table view only (desktop).
export function ColumnPicker({ choices, onToggle }: { choices: ColumnChoice[]; onToggle: (key: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="text-[11px] font-medium text-accent-400">Columns</span>
      {choices.map((choice) => (
        <label key={choice.key} className="flex cursor-pointer items-center gap-1.5 text-sm text-accent-50">
          <input
            type="checkbox"
            checked={choice.shown}
            onChange={() => onToggle(choice.key)}
            className="h-3.5 w-3.5 cursor-pointer accent-accent-500"
          />
          {choice.label}
        </label>
      ))}
    </div>
  );
}
