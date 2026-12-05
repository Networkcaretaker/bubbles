import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Plus, Search } from 'lucide-react';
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
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS, itemCategoryLabel } from '../../functions/catalog_functions';
import { NEW_ITEM_SET, formatSetLines, setPieceCount } from '../../functions/item_set_functions';
import { itemLineName } from '../../functions/batch_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import type { CatalogItem } from '../../types/item_interface';
import type { ItemSet } from '../../types/item_set_interface';
import { itemHooks, itemSetHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { ItemSetDetailsForm } from './Form';
import type { ItemSetDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const sets = itemSetHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const createSet = itemSetHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('item-sets');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('item-sets');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'category', 'status']);
  const { q: search, category, status } = filters.values;

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  // New sets start with the basics; their items are added on the set's page
  const handleAdd = async (details: ItemSetDetailsValues) => {
    let created;
    try {
      created = await createSet.mutateAsync({ ...details, lines: [], itemIds: [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its items below.`);
    navigate(`/item-sets/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    category && labelFrom<string>(ITEM_CATEGORY_OPTIONS, category),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  // Search finds a set by its name or any of its items ("pillow")
  const listFilter = (set: ItemSet) =>
    matchesSearch(search, set.name, itemCategoryLabel(set.category), ...set.lines.map((line) => itemLineName(line, itemById))) &&
    (!category || set.category === category) &&
    (!status || set.status === status);
  const empty = <EmptyState icon={Boxes} title="No item sets yet" message="Add a set with the + button, e.g. Superking Linen Set." />;
  const noMatchMessage = 'No item sets match your search or filters.';
  const columns = tableColumns(itemById);

  return (
    <Page
      title="Item Sets"
      icon={Boxes}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add item set" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton
              icon={Search}
              label="Search and filter"
              active={showFilter}
              dot={filters.active && !showFilter}
              onClick={() => setShowFilter(!showFilter)}
            />
          )}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New item set</p>
            <ItemSetDetailsForm
              initial={NEW_ITEM_SET}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add item set"
              submitting={createSet.isPending}
            />
          </div>
        </Panel>
      )}

      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Set or item name…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Category">
            <Select compact placeholder="All" options={ITEM_CATEGORY_OPTIONS} value={category} onChange={(e) => filters.set('category', e.target.value)} />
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
          columns={table.visible(columns)}
          rowLink={(set) => `/item-sets/${set.id}`}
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
                to={`/item-sets/${set.id}`}
                title={set.name}
                subtitle={`${itemCategoryLabel(set.category)} · ${plural(setPieceCount(set), 'piece')}`}
                avatar={<Avatar name={set.name} />}
                badge={set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                set={set}
                items={itemById}
                expanded={expandedId === set.id}
                onToggle={() => setExpandedId((current) => (current === set.id ? null : set.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the set
function tableColumns(items: Map<string, CatalogItem>): TableColumn<ItemSet>[] {
  return [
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
    { key: 'category', header: 'Category', sortValue: (set) => itemCategoryLabel(set.category), render: (set) => itemCategoryLabel(set.category) },
    { key: 'items', header: 'Items', render: (set) => (set.lines.length ? formatSetLines(set, items) : <span className="text-muted-300">–</span>) },
    {
      key: 'pieces',
      header: 'Pieces',
      className: 'text-center',
      sortValue: (set) => setPieceCount(set),
      render: (set) => <CountCell count={setPieceCount(set)} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (set) => set.status,
      render: (set) => (set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
