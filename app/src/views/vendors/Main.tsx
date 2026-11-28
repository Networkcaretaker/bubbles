import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Handshake, Plus, Search } from 'lucide-react';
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
import type { Vendor } from '../../types/vendor_interface';
import { formatArrangements } from '../../functions/vendor_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { VENDOR_TYPE_OPTIONS, vendorTypeLabel } from '../../functions/vendor_functions';
import { vendorHooks } from '../../hooks/vendorHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { VendorDetailsForm } from './Form';
import type { VendorDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const vendors = vendorHooks.useList();
  const createVendor = vendorHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('vendors');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('vendors');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'type', 'status']);
  const { q: search, type, status } = filters.values;

  // New vendors start with their details; contact and arrangements are added on their page
  const handleAdd = async (details: VendorDetailsValues) => {
    let created;
    try {
      created = await createVendor.mutateAsync({
        ...details,
        phone: '',
        email: '',
        address: {},
        goingOut: null,
        comingBack: null,
        turnaroundDays: null,
        paymentMethod: null,
        notes: [],
      });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add their contact info and contacts below.`);
    navigate(`/vendors/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    type && labelFrom<string>(VENDOR_TYPE_OPTIONS, type),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (vendor: Vendor) =>
    matchesSearch(search, vendor.name, vendor.phone, vendor.email, vendor.taxId, vendorTypeLabel(vendor.type)) &&
    (!type || vendor.type === type) &&
    (!status || vendor.status === status);
  const empty = <EmptyState icon={Handshake} title="No vendors yet" message="Add a vendor with the + button at the top." />;
  const noMatchMessage = 'No vendors match your search or filters.';
  const columns = tableColumns();

  return (
    <Page
      title="Vendors"
      icon={Handshake}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add vendor" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New vendor</p>
            <VendorDetailsForm
              initial={{ name: '', type: 'carpet-cleaner', status: 'active', taxId: '' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add vendor"
              submitting={createVendor.isPending}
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
            <Input compact type="search" placeholder="Name, phone, email or NIF…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={VENDOR_TYPE_OPTIONS} value={type} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={vendors}
          getKey={(vendor) => vendor.id}
          columns={table.visible(columns)}
          rowLink={(vendor) => `/vendors/${vendor.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={vendors}
          getKey={(vendor) => vendor.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(vendor) =>
            view === 'tiles' ? (
              <Tile
                to={`/vendors/${vendor.id}`}
                title={vendor.name}
                subtitle={vendorTypeLabel(vendor.type)}
                avatar={<Avatar name={vendor.name} />}
                badge={vendor.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                vendor={vendor}
                expanded={expandedId === vendor.id}
                onToggle={() => setExpandedId((current) => (current === vendor.id ? null : vendor.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the vendor
function tableColumns(): TableColumn<Vendor>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (vendor) => vendor.name,
      render: (vendor) => (
        <div className="flex items-center gap-2">
          <Avatar name={vendor.name} size="sm" />
          <span className="font-medium text-white">{vendor.name}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortValue: (vendor) => vendorTypeLabel(vendor.type), render: (vendor) => vendorTypeLabel(vendor.type) },
    { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (vendor) => vendor.phone || <span className="text-muted-300">–</span> },
    { key: 'email', header: 'Email', render: (vendor) => vendor.email || <span className="text-muted-300">–</span> },
    { key: 'usually', header: 'Usually', render: (vendor) => formatArrangements(vendor) || <span className="text-muted-300">–</span> },
    {
      key: 'status',
      header: 'Status',
      sortValue: (vendor) => vendor.status,
      render: (vendor) => (vendor.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
