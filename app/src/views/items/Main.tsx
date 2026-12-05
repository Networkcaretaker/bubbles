import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronDown, Plus, Search, Shirt } from 'lucide-react';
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
import { labelFrom } from '../../functions/shared_functions';
import { dryingLabel, formatProcess, itemSizeLabel, usualServices } from '../../functions/catalog_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS, catalogueIssues, itemCategoryLabel } from '../../functions/catalog_functions';
import type { CatalogItem } from '../../types/item_interface';
import type { Service } from '../../types/service_interface';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { ItemDetailsForm } from './Form';
import type { ItemDetailsValues } from './Form';

// Things to tidy in the catalogue (Phase 8a), collapsed to one line until opened
function CatalogueCheck({ items, services }: { items: CatalogItem[]; services: Service[] }) {
  const [open, setOpen] = useState(false);
  const issues = catalogueIssues(items, services);
  if (issues.length === 0) return null;
  return (
    <Panel>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 text-left text-sm text-warning-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="flex-1">
          Catalogue check: {issues.length} {issues.length === 1 ? 'thing' : 'things'} to look at
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="mt-2 space-y-1 text-sm">
          {issues.map((issue, index) => (
            <li key={index}>
              <Link to={issue.itemId ? `/items/${issue.itemId}` : `/services/${issue.serviceId}`} className="text-accent-100 hover:text-white">
                {issue.message}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function Main() {
  const navigate = useNavigate();
  const items = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const createItem = itemHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('items');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('items');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'category', 'status']);
  const { q: search, category, status } = filters.values;

  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);

  // New items start with the basics; sizes and prices are added on their page
  const handleAdd = async (details: ItemDetailsValues) => {
    let created;
    try {
      created = await createItem.mutateAsync({ ...details, sizes: [], prices: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its sizes and prices below.`);
    navigate(`/items/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    category && labelFrom<string>(ITEM_CATEGORY_OPTIONS, category),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (item: CatalogItem) =>
    matchesSearch(search, item.name, item.reference ?? '', itemCategoryLabel(item.category)) &&
    (!category || item.category === category) &&
    (!status || item.status === status);
  const empty = <EmptyState icon={Shirt} title="No items yet" message="Add an item with the + button at the top." />;
  const noMatchMessage = 'No items match your search or filters.';
  const columns = tableColumns(serviceById);

  return (
    <Page
      title="Items"
      icon={Shirt}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add item" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New item</p>
            <ItemDetailsForm
              initial={{ name: '', category: 'bed-linen', status: 'active', drying: 'tumble' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add item"
              submitting={createItem.isPending}
            />
          </div>
        </Panel>
      )}

      {!adding && items.data && services.length > 0 && <CatalogueCheck items={items.data} services={services} />}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Item name or reference…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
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
          query={items}
          getKey={(item) => item.id}
          columns={table.visible(columns)}
          rowLink={(item) => `/items/${item.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={items}
          getKey={(item) => item.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(item) =>
            view === 'tiles' ? (
              <Tile
                to={`/items/${item.id}`}
                title={item.name}
                subtitle={itemCategoryLabel(item.category)}
                avatar={<Avatar name={item.name} />}
                badge={item.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                item={item}
                services={serviceById}
                expanded={expandedId === item.id}
                onToggle={() => setExpandedId((current) => (current === item.id ? null : item.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the item
function tableColumns(services: Map<string, Service>): TableColumn<CatalogItem>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (item) => item.name,
      render: (item) => (
        <div className="flex items-center gap-2">
          <Avatar name={item.name} size="sm" />
          <span className="font-medium text-white">{item.name}</span>
        </div>
      ),
    },
    { key: 'category', header: 'Category', sortValue: (item) => itemCategoryLabel(item.category), render: (item) => itemCategoryLabel(item.category) },
    {
      key: 'process',
      header: 'Usual services',
      render: (item) => (usualServices(item).length ? formatProcess(usualServices(item), services) : <span className="text-muted-300">–</span>),
    },
    { key: 'drying', header: 'Drying', sortValue: (item) => (item.drying ? dryingLabel(item.drying) : undefined), render: (item) => (item.drying ? dryingLabel(item.drying) : <span className="text-muted-300">–</span>) },
    { key: 'sizes', header: 'Sizes', render: (item) => ((item.sizes ?? []).length ? (item.sizes ?? []).map(itemSizeLabel).join(', ') : <span className="text-muted-300">–</span>) },
    {
      key: 'prices',
      header: 'Prices',
      className: 'text-center',
      sortValue: (item) => (item.prices ?? []).length,
      render: (item) => <CountCell count={(item.prices ?? []).length} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (item) => item.status,
      render: (item) => (item.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
