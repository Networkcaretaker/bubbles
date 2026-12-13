import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, Menu, PackagePlus, Search, ShoppingCart, Warehouse } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { MenuButton } from '../../components/ui/MenuButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { DataList } from '../../components/ui/DataList';
import { ViewSwitcher } from '../../components/ui/ListView';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useStock } from '../../hooks/stockHooks';
import { matchesSearch } from '../../lib/search';
import { formatEuro } from '../../functions/catalog_functions';
import { formatStock, leftByBrand } from '../../functions/stock_functions';
import type { ProductStock } from '../../functions/stock_functions';
import type { Product, ProductType } from '../../types/product_interface';
import { PRODUCT_TYPE_OPTIONS, productTypeLabel } from '../../functions/washing_functions';
import type { ProductBrand } from '../../types/stock_interface';
import Card from './Card';
import { AddToListForm } from './AddToListForm';
import { StockTakes } from './StockTakes';

interface Row {
  id: string;
  product: Product;
  stock: ProductStock | undefined;
}

const LEVEL_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'counted', label: 'Counted' },
  { value: 'not-counted', label: 'Not counted yet' },
];

// Stock (James, 2026-12-13): the products and their stock, worked out from the last stock take, the deliveries since
// and what washing used since (oldest delivery first). Low first. The card adds a product to a shopping list. The
// menu opens the shopping list and the deliveries (recorded there), and shows the stock take with the recent ones.
export default function Main() {
  const navigate = useNavigate();
  const stock = useStock();
  const [panel, setPanel] = useState<'count' | null>(null);
  const [adding, setAdding] = useState<Product | null>(null); // Being added to a shopping list
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('stock');
  const table = useTableColumns('stock');
  const filters = useUrlFilters(['q', 'type', 'level']);
  const { q: search, type, level } = filters.values;

  // Active products that have brands or stock, Low first
  const rows: Row[] = stock.products
    .filter((product) => product.status !== 'inactive' && (stock.brands.some((brand) => brand.productId === product.id) || stock.byProduct.get(product.id)?.tracked))
    .map((product) => ({ id: product.id, product, stock: stock.byProduct.get(product.id) }))
    .sort((a, b) => Number(Boolean(b.stock?.low)) - Number(Boolean(a.stock?.low)) || a.product.name.localeCompare(b.product.name));
  const query = { data: rows, isLoading: stock.isLoading, error: stock.error, refetch: stock.refetch };

  const brandNames = (productId: string) => stock.brands.filter((brand) => brand.productId === productId).flatMap((brand) => [brand.brand, brand.pack]);
  const listFilter = (row: Row) =>
    matchesSearch(search, row.product.name, ...brandNames(row.product.id)) &&
    (!type || row.product.type === type) &&
    (!level || (level === 'low' ? Boolean(row.stock?.low) : level === 'counted' ? Boolean(row.stock?.tracked) : !row.stock?.tracked));
  const summary = [search && `“${search}”`, type && productTypeLabel(type as ProductType), level && LEVEL_OPTIONS.find((option) => option.value === level)?.label].filter((part): part is string => Boolean(part));
  const empty = <EmptyState icon={Warehouse} title="No stock yet" message="Add brands on each product’s page, then record a stock take or a delivery." />;
  const columns = tableColumns(stock.brands);
  const busy = panel !== null || adding !== null;

  return (
    <Page
      title="Stock"
      icon={Warehouse}
      subtitle={!busy && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <MenuButton
            icon={Menu}
            label="Shopping list, deliveries and stock take"
            menuLabel="Stock"
            options={[
              { key: 'list', label: 'Shopping list', icon: ShoppingCart, onSelect: () => navigate('/stock/shopping-list') },
              { key: 'deliveries', label: 'Deliveries', icon: PackagePlus, onSelect: () => navigate('/stock/deliveries') },
              {
                key: 'count',
                label: 'Stock take',
                icon: ClipboardCheck,
                onSelect: () => {
                  setPanel('count');
                  setAdding(null);
                },
              },
            ]}
            active={panel === 'count'}
          />
          {!busy && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!busy && <IconButton icon={Search} label="Search and filter" active={showFilter} dot={filters.active && !showFilter} onClick={() => setShowFilter(!showFilter)} />}
        </>
      }
    >
      {panel === 'count' && <StockTakes onClose={() => setPanel(null)} />}

      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">Add {adding.name} to the shopping list</p>
            <AddToListForm product={adding} onDone={() => setAdding(null)} />
          </div>
        </Panel>
      )}

      {!busy && showFilter && (
        <FilterPanel onClear={filters.clear} canClear={filters.active} footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}>
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Product, brand or pack…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={PRODUCT_TYPE_OPTIONS} value={type} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Stock">
            <Select compact placeholder="All" options={LEVEL_OPTIONS} value={level} onChange={(e) => filters.set('level', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!busy && view === 'table' && (
        <DataTable
          query={query}
          getKey={(row) => row.id}
          columns={table.visible(columns)}
          rowLink={(row) => `/products/${row.product.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage="No products match your search or filters."
        />
      )}

      {!busy && view !== 'table' && (
        <DataList
          query={query}
          getKey={(row) => row.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage="No products match your search or filters."
          renderItem={(row) =>
            view === 'tiles' ? (
              <Tile
                to={`/products/${row.product.id}`}
                title={row.product.name}
                subtitle={row.stock?.tracked ? formatStock(row.stock.total, row.stock.unit) : 'Not counted yet'}
                avatar={<Avatar name={row.product.name} />}
                badge={row.stock?.low ? <Badge tone="warning">Low</Badge> : undefined}
              />
            ) : (
              <Card
                product={row.product}
                stock={row.stock}
                brands={stock.brands}
                expanded={expandedId === row.id}
                onToggle={() => setExpandedId((current) => (current === row.id ? null : row.id))}
                onAddToList={() => {
                  setAdding(row.product);
                  setPanel(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the product
function tableColumns(brands: ProductBrand[]): TableColumn<Row>[] {
  const dash = <span className="text-muted-300">–</span>;
  return [
    {
      key: 'name',
      header: 'Product',
      sortValue: (row) => row.product.name,
      render: (row) => (
        <div className="flex items-center gap-2">
          <Avatar name={row.product.name} size="sm" />
          <span className="font-medium text-white">{row.product.name}</span>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      sortValue: (row) => (row.stock?.tracked ? row.stock.total : -Infinity),
      render: (row) => (row.stock?.tracked ? <span className={row.stock.total < 0 ? 'text-danger-300' : ''}>{formatStock(row.stock.total, row.stock.unit)}</span> : <span className="text-muted-300">Not counted</span>),
    },
    {
      key: 'packs',
      header: 'On the shelf',
      render: (row) => (row.stock?.tracked ? leftByBrand(row.stock, brands).map((entry) => `${entry.name} ${formatStock(entry.left, row.stock?.unit ?? 'ml')}`).join(' · ') || dash : dash),
    },
    { key: 'days', header: 'Days left', sortValue: (row) => row.stock?.daysLeft ?? Infinity, render: (row) => (row.stock?.daysLeft != null ? `about ${row.stock.daysLeft}` : dash) },
    { key: 'value', header: 'Value', sortValue: (row) => row.stock?.value ?? 0, render: (row) => (row.stock?.value ? formatEuro(row.stock.value) : dash) },
    {
      key: 'reorder',
      header: 'Reorder at',
      render: (row) => (row.product.reorderLevel != null ? formatStock(row.product.reorderLevel, row.product.unit ?? 'ml') : dash),
    },
    { key: 'level', header: 'Status', sortValue: (row) => Number(Boolean(row.stock?.low)), render: (row) => (row.stock?.low ? <Badge tone="warning">Low</Badge> : dash) },
  ];
}
