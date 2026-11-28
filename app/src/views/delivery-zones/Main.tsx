import { useMemo, useState } from 'react';
import { Map as MapIcon, Plus, Search } from 'lucide-react';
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
import type { DeliveryZone } from '../../types/delivery_zone_interface';
import { formatZonePrice } from '../../functions/delivery_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { NEW_DELIVERY_ZONE, ZONE_PRICING_OPTIONS } from '../../functions/delivery_functions';
import { deliveryZoneHooks } from '../../hooks/deliveryHooks';
import { clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { DeliveryZoneForm } from './Form';
import type { DeliveryZoneValues } from './Form';

export default function Main() {
  const zones = deliveryZoneHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const createZone = deliveryZoneHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('delivery-zones');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('delivery-zones');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'pricing', 'status']);
  const { q: search, pricing, status } = filters.values;

  const jobCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) if (job.deliveryZoneId) counts.set(job.deliveryZoneId, (counts.get(job.deliveryZoneId) ?? 0) + 1);
    return counts;
  }, [jobs]);

  const handleAdd = async (values: DeliveryZoneValues) => {
    try {
      await createZone.mutateAsync({ ...values, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    setAdding(false);
  };

  const summary = [
    search && `“${search}”`,
    pricing && labelFrom<string>(ZONE_PRICING_OPTIONS, pricing),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (zone: DeliveryZone) =>
    matchesSearch(search, zone.name, ...zone.places) && (!pricing || zone.pricing === pricing) && (!status || zone.status === status);
  const empty = <EmptyState
      icon={MapIcon}
      title="No delivery zones yet"
      message="Add zones with the + button, e.g. Free (regular ports), Zone 1 €30, Zone 2 €40, Distance €2/km."
    />;
  const noMatchMessage = 'No delivery zones match your search or filters.';
  const columns = tableColumns((zone) => jobCounts.get(zone.id) ?? 0);

  return (
    <Page
      title="Delivery Zones"
      icon={MapIcon}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add delivery zone" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New delivery zone</p>
            <DeliveryZoneForm
              initial={NEW_DELIVERY_ZONE}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add delivery zone"
              submitting={createZone.isPending}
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
            <Input compact type="search" placeholder="Name, port or town…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Price">
            <Select compact placeholder="All" options={ZONE_PRICING_OPTIONS} value={pricing} onChange={(e) => filters.set('pricing', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={zones}
          getKey={(zone) => zone.id}
          columns={table.visible(columns)}
          rowLink={(zone) => `/delivery-zones/${zone.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={zones}
          getKey={(zone) => zone.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(zone) =>
            view === 'tiles' ? (
              <Tile
                to={`/delivery-zones/${zone.id}`}
                title={zone.name}
                subtitle={formatZonePrice(zone)}
                avatar={<Avatar name={zone.name} />}
                badge={zone.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                zone={zone}
                jobCount={jobCounts.get(zone.id) ?? 0}
                expanded={expandedId === zone.id}
                onToggle={() => setExpandedId((current) => (current === zone.id ? null : zone.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the zone. Client Jobs = jobs with it as their usual zone.
function tableColumns(jobCount: (zone: DeliveryZone) => number): TableColumn<DeliveryZone>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (zone) => zone.name,
      render: (zone) => (
        <div className="flex items-center gap-2">
          <Avatar name={zone.name} size="sm" />
          <span className="font-medium text-white">{zone.name}</span>
        </div>
      ),
    },
    { key: 'price', header: 'Price', render: (zone) => formatZonePrice(zone) },
    { key: 'places', header: 'Ports and towns', render: (zone) => (zone.places.length ? zone.places.join(', ') : <span className="text-muted-300">–</span>) },
    {
      key: 'jobs',
      header: 'Client Jobs',
      className: 'text-center whitespace-nowrap',
      sortValue: (zone) => jobCount(zone),
      render: (zone) => <CountCell count={jobCount(zone)} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (zone) => zone.status,
      render: (zone) => (zone.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
