import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlaskConical, Plus, Search } from 'lucide-react';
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
import type { Product } from '../../types/product_interface';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { DEFAULT_PRODUCT_UNIT, PRODUCT_TYPE_OPTIONS, productTypeLabel, productUnitLabel } from '../../functions/washing_functions';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { productBrandHooks } from '../../hooks/stockHooks';
import { productHooks } from '../../hooks/washingHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { ProductDetailsForm } from './Form';
import type { ProductDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const products = productHooks.useList();
  const { data: brands = [] } = productBrandHooks.useList();
  // Each product's brand names, for searching (e.g. Bosque Verde) and the Brands column
  const brandsOf = (productId: string) => brands.filter((brand) => brand.productId === productId).map((brand) => brand.brand);
  const createProduct = productHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('products');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('products');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'type', 'status']);
  const { q: search, type, status } = filters.values;

  const handleAdd = async (details: ProductDetailsValues) => {
    let created;
    try {
      created = await createProduct.mutateAsync({ ...details, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added`);
    navigate(`/products/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    type && labelFrom<string>(PRODUCT_TYPE_OPTIONS, type),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (product: Product) =>
    matchesSearch(search, product.name, productTypeLabel(product.type), ...brandsOf(product.id)) &&
    (!type || product.type === type) &&
    (!status || product.status === status);
  const empty = <EmptyState icon={FlaskConical} title="No products yet" message="Add a product with the + button at the top." />;
  const noMatchMessage = 'No products match your search or filters.';
  const columns = tableColumns(brandsOf);

  return (
    <Page
      title="Products"
      icon={FlaskConical}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add product" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New product</p>
            <ProductDetailsForm
              initial={{ name: '', type: 'detergent', status: 'active', unit: DEFAULT_PRODUCT_UNIT }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add product"
              submitting={createProduct.isPending}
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
            <Input compact type="search" placeholder="Name, type or brand…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={PRODUCT_TYPE_OPTIONS} value={type} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={products}
          getKey={(product) => product.id}
          columns={table.visible(columns)}
          rowLink={(product) => `/products/${product.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={products}
          getKey={(product) => product.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(product) =>
            view === 'tiles' ? (
              <Tile
                to={`/products/${product.id}`}
                title={product.name}
                subtitle={productTypeLabel(product.type)}
                avatar={<Avatar name={product.name} />}
                badge={product.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                product={product}
                brands={brandsOf(product.id)}
                expanded={expandedId === product.id}
                onToggle={() => setExpandedId((current) => (current === product.id ? null : product.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the product
function tableColumns(brandsOf: (productId: string) => string[]): TableColumn<Product>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (product) => product.name,
      render: (product) => (
        <div className="flex items-center gap-2">
          <Avatar name={product.name} size="sm" />
          <span className="font-medium text-white">{product.name}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortValue: (product) => productTypeLabel(product.type), render: (product) => productTypeLabel(product.type) },
    {
      key: 'brands',
      header: 'Brands',
      sortValue: (product) => brandsOf(product.id).length,
      render: (product) => [...new Set(brandsOf(product.id))].join(', ') || <span className="text-muted-300">–</span>,
    },
    { key: 'unit', header: 'Unit', sortValue: (product) => product.unit ?? '', render: (product) => (product.unit ? productUnitLabel(product.unit) : <span className="text-muted-300">–</span>) },
    {
      key: 'status',
      header: 'Status',
      sortValue: (product) => product.status,
      render: (product) => (product.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
