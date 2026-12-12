import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers2, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { CountCell, DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { labelFrom, plural } from '../../functions/shared_functions';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { NEW_BATCH_SET, batchSetNames, batchSetPieceCount, batchesText } from '../../functions/batch_set_functions';
import { itemLineName } from '../../functions/batch_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import type { BatchSet } from '../../types/batch_set_interface';
import { batchSetHooks, itemHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { BatchSetDetailsForm } from './Form';
import type { BatchSetDetailsValues } from './Form';

// Setup → Batch Sets (James, 2026-12-12): saved groups of batches with their items, e.g. "5 cabin motor yacht" with a
// batch per cabin. A work order can add a whole set in one go (its Batches section).
export default function Main() {
  const navigate = useNavigate();
  const sets = batchSetHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const createSet = batchSetHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('batch-sets');
  const table = useTableColumns('batch-sets');

  const filters = useUrlFilters(['q', 'status']);
  const { q: search, status } = filters.values;

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  // New sets start with the basics; their batches are added on the set's page
  const handleAdd = async (details: BatchSetDetailsValues) => {
    let created;
    try {
      created = await createSet.mutateAsync({ ...details, batches: [], itemIds: [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its batches below.`);
    navigate(`/batch-sets/${created.id}`);
  };

  const summary = [search && `“${search}”`, status && labelFrom<string>(STATUS_OPTIONS, status)].filter((part): part is string => Boolean(part));

  // Search finds a set by its name, a batch's name ("master cabin") or any of its items ("pillow")
  const listFilter = (set: BatchSet) =>
    matchesSearch(search, set.name, ...set.batches.map((batch) => batch.name), ...set.batches.flatMap((batch) => batch.lines.map((line) => itemLineName(line, itemById)))) &&
    (!status || set.status === status);
  const empty = <EmptyState icon={Layers2} title="No batch sets yet" message="Add a set with the + button, e.g. 5 cabin motor yacht." />;
  const noMatchMessage = 'No batch sets match your search or filters.';

  return (
    <Page
      title="Batch Sets"
      icon={Layers2}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add batch set" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton icon={Search} label="Search and filter" active={showFilter} dot={filters.active && !showFilter} onClick={() => setShowFilter(!showFilter)} />
          )}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New batch set</p>
            <BatchSetDetailsForm initial={NEW_BATCH_SET} onSubmit={handleAdd} onCancel={() => setAdding(false)} submitLabel="Add batch set" submitting={createSet.isPending} />
          </div>
        </Panel>
      )}

      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(COLUMNS)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Set, batch or item name…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={sets}
          getKey={(set) => set.id}
          columns={table.visible(COLUMNS)}
          rowLink={(set) => `/batch-sets/${set.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={sets}
          getKey={(set) => set.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(set) =>
            view === 'tiles' ? (
              <Tile
                to={`/batch-sets/${set.id}`}
                title={set.name}
                subtitle={`${batchesText(set.batches.length)} · ${plural(batchSetPieceCount(set), 'piece')}`}
                avatar={<Avatar name={set.name} />}
                badge={set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card set={set} items={itemById} expanded={expandedId === set.id} onToggle={() => setExpandedId((current) => (current === set.id ? null : set.id))} />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the set
const COLUMNS: TableColumn<BatchSet>[] = [
  {
    key: 'name',
    header: 'Name',
    sortValue: (set) => set.name,
    render: (set) => (
      <div className="flex items-center gap-2">
        <Avatar name={set.name} size="sm" />
        <span className="font-medium text-white">{set.name}</span>
      </div>
    ),
  },
  { key: 'batches', header: 'Batches', render: (set) => (set.batches.length ? batchSetNames(set) : <span className="text-muted-300">–</span>) },
  { key: 'count', header: 'How many', className: 'text-center', sortValue: (set) => set.batches.length, render: (set) => <CountCell count={set.batches.length} /> },
  { key: 'pieces', header: 'Pieces', className: 'text-center', sortValue: (set) => batchSetPieceCount(set), render: (set) => <CountCell count={batchSetPieceCount(set)} /> },
  {
    key: 'status',
    header: 'Status',
    sortValue: (set) => set.status,
    render: (set) => (set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
  },
];
