import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, WashingMachine } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { labelFrom } from '../../functions/shared_functions';
import type { Service } from '../../types/service_interface';
import { formatPrice } from '../../functions/catalog_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { SERVICE_CATEGORY_OPTIONS, STATUS_OPTIONS, serviceCategoryLabel } from '../../functions/catalog_functions';
import { serviceHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { ServiceDetailsForm } from './Form';
import type { ServiceDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const services = serviceHooks.useList();
  const createService = serviceHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('services');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('services');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'category', 'status']);
  const { q: search, category, status } = filters.values;

  // New services start with the basics; prices are added on their page
  const handleAdd = async (details: ServiceDetailsValues) => {
    let created;
    try {
      created = await createService.mutateAsync({ ...details, prices: [], provider: 'in-house', defaultVendorId: null });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its prices below.`);
    navigate(`/services/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    category && labelFrom<string>(SERVICE_CATEGORY_OPTIONS, category),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (service: Service) =>
    matchesSearch(search, service.name, service.description, serviceCategoryLabel(service.category)) &&
    (!category || service.category === category) &&
    (!status || service.status === status);
  const empty = <EmptyState icon={WashingMachine} title="No services yet" message="Add a service with the + button at the top." />;
  const noMatchMessage = 'No services match your search or filters.';
  const columns = tableColumns();

  return (
    <Page
      title="Services"
      icon={WashingMachine}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add service" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New service</p>
            <ServiceDetailsForm
              initial={{ name: '', category: 'machine-service', status: 'active', description: '' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add service"
              submitting={createService.isPending}
            />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Service name or description…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Category">
            <Select compact placeholder="All" options={SERVICE_CATEGORY_OPTIONS} value={category} onChange={(e) => filters.set('category', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={services}
          getKey={(service) => service.id}
          columns={table.visible(columns)}
          rowLink={(service) => `/services/${service.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={services}
          getKey={(service) => service.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(service) =>
            view === 'tiles' ? (
              <Tile
                to={`/services/${service.id}`}
                title={service.name}
                subtitle={serviceCategoryLabel(service.category)}
                avatar={<Avatar name={service.name} />}
                badge={service.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : service.provider === 'outsourced' ? <Badge tone="purple">Outsourced</Badge> : undefined}
              />
            ) : (
              <Card
                service={service}
                expanded={expandedId === service.id}
                onToggle={() => setExpandedId((current) => (current === service.id ? null : service.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the service
function tableColumns(): TableColumn<Service>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (service) => service.name,
      render: (service) => (
        <div className="flex items-center gap-2">
          <Avatar name={service.name} size="sm" />
          <span className="font-medium text-white">{service.name}</span>
        </div>
      ),
    },
    { key: 'category', header: 'Category', sortValue: (service) => serviceCategoryLabel(service.category), render: (service) => serviceCategoryLabel(service.category) },
    {
      key: 'prices',
      header: 'Default prices',
      render: (service) => (service.prices.length ? service.prices.map((entry) => formatPrice(entry.price, entry.unit)).join(', ') : <span className="text-muted-300">–</span>),
    },
    {
      key: 'provider',
      header: 'Done by',
      sortValue: (service) => service.provider,
      render: (service) => (service.provider === 'outsourced' ? <Badge tone="purple">Outsourced</Badge> : <span className="text-muted-300">In-house</span>),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (service) => service.status,
      render: (service) => (service.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
