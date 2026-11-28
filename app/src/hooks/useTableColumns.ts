import { useListViewStore } from '../stores/listViewStore';
import type { TableColumn } from '../components/ui/DataTable';
import type { ColumnChoice } from '../components/ui/ColumnPicker';

const NONE: string[] = [];

// Which table columns are shown, chosen with checkboxes in the filter panel and remembered on this device.
// The first column (the name) is always shown and isn't offered.
//   const table = useTableColumns('clients');
//   table.isShown('jobs')  → e.g. only load the job counts when their column is showing
//   <DataTable columns={table.visible(columns)} … />
//   <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />
export function useTableColumns(list: string) {
  const hidden = useListViewStore((state) => state.hiddenColumns[list]) ?? NONE;
  const toggleColumn = useListViewStore((state) => state.toggleColumn);

  const isShown = (key: string) => !hidden.includes(key);

  return {
    isShown,
    toggle: (key: string) => toggleColumn(list, key),
    visible: <T,>(columns: TableColumn<T>[]) => columns.filter((column, index) => index === 0 || isShown(column.key)),
    choices: <T,>(columns: TableColumn<T>[]): ColumnChoice[] =>
      columns.slice(1).map((column) => ({ key: column.key, label: column.header, shown: isShown(column.key) })),
  };
}
