import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Store } from 'lucide-react';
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
import type { Supplier } from '../../types/supplier_interface';
import { SUPPLIER_BUYING_OPTIONS, formatSupplierUsual } from '../../functions/supplier_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { supplierHooks } from '../../hooks/supplierHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { SupplierDetailsForm } from './Form';
import type { SupplierDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const suppliers = supplierHooks.useList();
  const createSupplier = supplierHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('suppliers');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('suppliers');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'buying', 'status']);
  const { q: search, buying, status } = filters.values;

  // New suppliers start with their details; contact info and the rest are added on their page
  const handleAdd = async (details: SupplierDetailsValues) => {
    let created;
    try {
      created = await createSupplier.mutateAsync({
        ...details,
        phone: '',
        email: '',
        website: '',
        address: {},
        buying: null,
        paymentMethod: null,
        notes: [],
      });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add their contact info and contacts below.`);
    navigate(`/suppliers/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    buying && labelFrom<string>(SUPPLIER_BUYING_OPTIONS, buying),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (supplier: Supplier) =>
    matchesSearch(search, supplier.name, supplier.phone, supplier.email, supplier.taxId, supplier.website) &&
    (!buying || supplier.buying === buying) &&
    (!status || supplier.status === status);
  const empty = <EmptyState icon={Store} title="No suppliers yet" message="Add a supplier with the + button at the top." />;
  const noMatchMessage = 'No suppliers match your search or filters.';
  const columns = tableColumns();

  return (
    <Page
      title="Suppliers"
      icon={Store}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add supplier" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New supplier</p>
            <SupplierDetailsForm
              initial={{ name: '', status: 'active', taxId: '' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add supplier"
              submitting={createSupplier.isPending}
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
          <FilterField label="How we buy">
            <Select compact placeholder="All" options={SUPPLIER_BUYING_OPTIONS} value={buying} onChange={(e) => filters.set('buying', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={suppliers}
          getKey={(supplier) => supplier.id}
          columns={table.visible(columns)}
          rowLink={(supplier) => `/suppliers/${supplier.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={suppliers}
          getKey={(supplier) => supplier.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(supplier) =>
            view === 'tiles' ? (
              <Tile
                to={`/suppliers/${supplier.id}`}
                title={supplier.name}
                subtitle={formatSupplierUsual(supplier) || 'Supplier'}
                avatar={<Avatar name={supplier.name} />}
                badge={supplier.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                supplier={supplier}
                expanded={expandedId === supplier.id}
                onToggle={() => setExpandedId((current) => (current === supplier.id ? null : supplier.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the supplier
function tableColumns(): TableColumn<Supplier>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (supplier) => supplier.name,
      render: (supplier) => (
        <div className="flex items-center gap-2">
          <Avatar name={supplier.name} size="sm" />
          <span className="font-medium text-white">{supplier.name}</span>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (supplier) => supplier.phone || <span className="text-muted-300">–</span> },
    { key: 'email', header: 'Email', render: (supplier) => supplier.email || <span className="text-muted-300">–</span> },
    { key: 'usually', header: 'Usually', render: (supplier) => formatSupplierUsual(supplier) || <span className="text-muted-300">–</span> },
    {
      key: 'status',
      header: 'Status',
      sortValue: (supplier) => supplier.status,
      render: (supplier) => (supplier.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
