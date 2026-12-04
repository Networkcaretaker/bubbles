import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { SearchX } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from './States';

export interface ListQuery<T> {
  data?: T[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => unknown;
}

interface ListStatesProps<T> {
  // Pass the result of a list hook straight in, e.g. clientHooks.useList()
  query: ListQuery<T>;
  filter?: (item: T) => boolean; // Search and filters
  empty: ReactNode; // Shown when there's nothing saved yet
  noMatchMessage?: string; // Shown when search/filters hide everything
  children: (visible: T[]) => ReactNode; // Renders the items left after filtering
}

// Loading, errors, empty lists and "no matches"; otherwise hands the visible items to children.
// Shared by DataList and DataTable.
export function ListStates<T>({ query, filter, empty, noMatchMessage, children }: ListStatesProps<T>) {
  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;

  const items = query.data ?? [];
  if (items.length === 0) return <>{empty}</>;

  const visible = filter ? items.filter(filter) : items;
  if (visible.length === 0) {
    return <EmptyState icon={SearchX} title={noMatchMessage ?? 'Nothing matches your search or filters.'} />;
  }
  return <>{children(visible)}</>;
}

interface DataListProps<T> extends Omit<ListStatesProps<T>, 'children'> {
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  // 'list': one card per row (default). 'tiles': a grid of small tiles, 2 across on a phone and 6 on desktop.
  layout?: 'list' | 'tiles';
}

// Handles loading, errors, empty lists and "no matches", then renders each item
export function DataList<T>({ getKey, renderItem, layout = 'list', ...states }: DataListProps<T>) {
  return (
    <ListStates {...states}>
      {(visible) => (
        <div className={layout === 'tiles' ? 'grid grid-cols-2 gap-2 md:grid-cols-6' : 'space-y-2'}>
          {visible.map((item) => (
            <Fragment key={getKey(item)}>{renderItem(item)}</Fragment>
          ))}
        </div>
      )}
    </ListStates>
  );
}
