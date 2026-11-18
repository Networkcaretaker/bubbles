import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlaskConical, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { DEFAULT_PRODUCT_UNIT, PRODUCT_TYPE_OPTIONS, productTypeLabel } from '../../functions/washing_functions';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { productHooks } from '../../hooks/washingHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { ProductDetailsForm } from './Form';
import type { ProductDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const products = productHooks.useList();
  const createProduct = productHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setType('');
      setStatus('');
    }
    setShowFilter(!showFilter);
  };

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

  return (
    <Page
      title="Products"
      icon={FlaskConical}
      actions={
        <>
          <IconButton icon={Plus} label="Add product" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New product</p>
            <ProductDetailsForm
              initial={{ name: '', type: 'detergent', status: 'active', unit: DEFAULT_PRODUCT_UNIT, brand: '', supplier: '' }}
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
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input
                type="search"
                placeholder="Name, brand or supplier…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <FieldRow>
              <Field label="Type">
                <Select placeholder="All" options={PRODUCT_TYPE_OPTIONS} value={type} onChange={(e) => setType(e.target.value)} />
              </Field>
              <Field label="Status">
                <Select placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      {!adding && (
        <DataList
          query={products}
          getKey={(product) => product.id}
          filter={(product) =>
            matchesSearch(search, product.name, product.brand, product.supplier, productTypeLabel(product.type)) &&
            (!type || product.type === type) &&
            (!status || product.status === status)
          }
          empty={<EmptyState icon={FlaskConical} title="No products yet" message="Add a product with the + button at the top." />}
          noMatchMessage="No products match your search or filters."
          renderItem={(product) => (
            <Card
              product={product}
              expanded={expandedId === product.id}
              onToggle={() => setExpandedId((current) => (current === product.id ? null : product.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
