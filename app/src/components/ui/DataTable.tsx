import { useState } from 'react';
import type { ComponentType, MouseEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { ListStates } from './DataList';
import type { ListQuery } from './DataList';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  // When set, clicking the header sorts by this value
  sortValue?: (item: T) => string | number | undefined | null;
  className?: string; // Extra classes for the column's cells, e.g. 'w-0 whitespace-nowrap'
}

interface DataTableProps<T> {
  query: ListQuery<T>;
  getKey: (item: T) => string;
  columns: TableColumn<T>[];
  rowLink?: (item: T) => string; // Clicking a row opens this page (links and buttons inside the row still work)
  filter?: (item: T) => boolean;
  empty: ReactNode;
  noMatchMessage?: string;
}

type Sort = { key: string; direction: 'asc' | 'desc' } | null;

function compare(a: string | number | undefined | null, b: string | number | undefined | null): number {
  if (a == null || a === '') return b == null || b === '' ? 0 : 1; // Blanks last
  if (b == null || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true });
}

// A list as a table, for desktop (see useListView). Same loading / empty / no-match handling as DataList.
// Rows stay in the order they're loaded until a sortable header is clicked (again to reverse it).
export function DataTable<T>({ query, getKey, columns, rowLink, filter, empty, noMatchMessage }: DataTableProps<T>) {
  const navigate = useNavigate();
  const [sort, setSort] = useState<Sort>(null);

  const toggleSort = (key: string) =>
    setSort((current) => (current?.key === key && current.direction === 'asc' ? { key, direction: 'desc' } : { key, direction: 'asc' }));

  const openRow = (event: MouseEvent, item: T) => {
    if (!rowLink || (event.target as Element).closest('a, button')) return;
    navigate(rowLink(item));
  };

  return (
    <ListStates query={query} filter={filter} empty={empty} noMatchMessage={noMatchMessage}>
      {(visible) => {
        const sortValue = sort && columns.find((column) => column.key === sort.key)?.sortValue;
        const flip = sort?.direction === 'desc' ? -1 : 1;
        const rows = sortValue ? [...visible].sort((a, b) => flip * compare(sortValue(a), sortValue(b))) : visible;

        return (
          <div className="overflow-x-auto rounded-xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-accent-500/50 text-xs font-semibold uppercase tracking-wider text-accent-400">
                  {columns.map((column) => {
                    const sorted = sort?.key === column.key ? sort.direction : null;
                    const Arrow = sorted === 'desc' ? ArrowDown : ArrowUp;
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                        className={`px-3 py-2 ${column.className ?? ''}`}
                      >
                        {column.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column.key)}
                            className="relative inline-flex items-center uppercase transition-colors hover:text-accent-200"
                          >
                            {column.header}
                            {/* Hangs just past the text, so centred headers line up with their column */}
                            <Arrow className={`absolute left-full ml-1 h-3 w-3 ${sorted ? '' : 'invisible'}`} />
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-accent-500/30">
                {rows.map((item) => (
                  <tr
                    key={getKey(item)}
                    onClick={(event) => openRow(event, item)}
                    className={`text-accent-50 transition-colors ${rowLink ? 'cursor-pointer hover:bg-accent-500/20' : ''}`}
                  >
                    {columns.map((column) => (
                      <td key={column.key} className={`px-3 py-2 align-middle ${column.className ?? ''}`}>
                        {column.render(item)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    </ListStates>
  );
}

// Small icon link or button for a table's actions column
export function TableAction({
  icon: Icon,
  label,
  href,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  href: string;
}) {
  const external = href.startsWith('http');
  return (
    <a
      href={href}
      title={label}
      aria-label={label}
      className="inline-flex rounded-md p-1.5 text-accent-400 transition-colors hover:bg-accent-700/50 hover:text-accent-200"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <Icon className="h-4 w-4" />
    </a>
  );
}

// A link inside a table cell (a count, or a client's name): no underline, a highlight on hover.
// For text links add "-mx-2" so the text still lines up with the column header.
export const cellLinkClass = 'rounded px-2 py-0.5 hover:bg-accent-500/40 hover:text-accent-200';

// A count cell, e.g. a number of jobs: a dash for none, "…" while the counts are still loading.
// to: the number is a link to that list (e.g. the client's jobs) instead of opening the row
export function CountCell({ count, to }: { count: number | undefined; to?: string }) {
  if (count === undefined) return <span className="text-muted-300">…</span>;
  if (!count) return <span className="text-muted-300">–</span>;
  if (!to) return <span className="font-medium text-white">{count}</span>;
  return (
    <Link to={to} className={`${cellLinkClass} font-medium text-white`}>
      {count}
    </Link>
  );
}
