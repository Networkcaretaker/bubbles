import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Droplets, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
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
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setCategory('');
      setStatus('');
    }
    setShowFilter(!showFilter);
  };

  // New programs start with their settings; products and defaults are added on their page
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

  return (
    <Page
      title="Wash Programs"
      icon={Droplets}
      actions={
        <>
          <IconButton icon={Plus} label="Add wash program" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New wash program</p>
            <WashProgramDetailsForm
              initial={{ name: '', status: 'active', cycle: '', temperature: null, spin: null, minutes: null }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add wash program"
              submitting={createProgram.isPending}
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
                placeholder="Name, cycle or product…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <FieldRow>
              <Field label="Default for">
                <Select placeholder="All" options={ITEM_CATEGORY_OPTIONS} value={category} onChange={(e) => setCategory(e.target.value)} />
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
          query={programs}
          getKey={(program) => program.id}
          filter={(program) =>
            matchesSearch(search, program.name, program.cycle, ...program.products.map((entry) => productNames.get(entry.productId))) &&
            (!category || program.defaultFor?.some((value) => value === category)) &&
            (!status || program.status === status)
          }
          empty={<EmptyState icon={Droplets} title="No wash programs yet" message="Add a wash program with the + button at the top." />}
          noMatchMessage="No wash programs match your search or filters."
          renderItem={(program) => (
            <Card
              program={program}
              productNames={productNames}
              expanded={expandedId === program.id}
              onToggle={() => setExpandedId((current) => (current === program.id ? null : program.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
