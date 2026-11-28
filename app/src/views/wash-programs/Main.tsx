import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Droplets, Plus, Search } from 'lucide-react';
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
import type { WashProgram } from '../../types/wash_program_interface';
import { formatRecipeProducts } from '../../functions/washing_functions';
import { itemCategoryLabel } from '../../functions/catalog_functions';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { ITEM_CATEGORY_OPTIONS, STATUS_OPTIONS } from '../../functions/catalog_functions';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { WashProgramDetailsForm } from './Form';
import type { WashProgramDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const programs = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const createProgram = washProgramHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('wash-programs');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('wash-programs');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'category', 'status']);
  const { q: search, category, status } = filters.values;

  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);

  // New recipes start with a name; products and defaults are added on their page
  const handleAdd = async (details: WashProgramDetailsValues) => {
    let created;
    try {
      created = await createProgram.mutateAsync({ ...details, products: [], defaultFor: [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its products below.`);
    navigate(`/wash-programs/${created.id}`);
  };

  const summary = [
    search && `“${search}”`,
    category && labelFrom<string>(ITEM_CATEGORY_OPTIONS, category),
    status && labelFrom<string>(STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (program: WashProgram) =>
    matchesSearch(search, program.name, ...program.products.map((entry) => productNames.get(entry.productId))) &&
    (!category || program.defaultFor?.some((value) => value === category)) &&
    (!status || program.status === status);
  const empty = <EmptyState icon={Droplets} title="No wash recipes yet" message="Add a wash recipe with the + button at the top." />;
  const noMatchMessage = 'No wash recipes match your search or filters.';
  const columns = tableColumns(productNames);

  return (
    <Page
      title="Wash Recipes"
      icon={Droplets}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add wash recipe" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New wash recipe</p>
            <WashProgramDetailsForm
              initial={{ name: '', status: 'active' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add wash recipe"
              submitting={createProgram.isPending}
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
            <Input compact type="search" placeholder="Name or product…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Default for">
            <Select compact placeholder="All" options={ITEM_CATEGORY_OPTIONS} value={category} onChange={(e) => filters.set('category', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={programs}
          getKey={(program) => program.id}
          columns={table.visible(columns)}
          rowLink={(program) => `/wash-programs/${program.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={programs}
          getKey={(program) => program.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(program) =>
            view === 'tiles' ? (
              <Tile
                to={`/wash-programs/${program.id}`}
                title={program.name}
                subtitle={formatRecipeProducts(program, productNames) || 'No products yet'}
                avatar={<Avatar name={program.name} />}
                badge={program.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
              />
            ) : (
              <Card
                program={program}
                productNames={productNames}
                expanded={expandedId === program.id}
                onToggle={() => setExpandedId((current) => (current === program.id ? null : program.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the wash recipe
function tableColumns(productNames: Map<string, string>): TableColumn<WashProgram>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (program) => program.name,
      render: (program) => (
        <div className="flex items-center gap-2">
          <Avatar name={program.name} size="sm" />
          <span className="font-medium text-white">{program.name}</span>
        </div>
      ),
    },
    { key: 'products', header: 'Products', render: (program) => formatRecipeProducts(program, productNames) || <span className="text-muted-300">–</span> },
    {
      key: 'defaultFor',
      header: 'Default for',
      render: (program) => (program.defaultFor?.length ? program.defaultFor.map((category) => itemCategoryLabel(category)).join(', ') : <span className="text-muted-300">–</span>),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (program) => program.status,
      render: (program) => (program.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : <span className="text-muted-300">Active</span>),
    },
  ];
}
