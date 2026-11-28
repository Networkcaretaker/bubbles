import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Footprints, Plus, Search, WandSparkles } from 'lucide-react';
import { WalkInForm } from './BillingForms';
import { ClientWizard } from './ClientWizard';
import type { WalkInValues } from './BillingForms';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { MenuButton } from '../../components/ui/MenuButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { CountCell, DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useTableColumns } from '../../hooks/useTableColumns';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import {
  CLIENT_STATUS_OPTIONS,
  CLIENT_STATUS_TONES,
  CLIENT_TYPE_OPTIONS,
  clientStatusLabel,
  clientTypeLabel,
} from '../../functions/client_functions';
import type { Client, ClientStatus, ClientType } from '../../types/client_interface';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { DetailsForm } from './Form';
import type { DetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const clients = clientHooks.useList();
  const createClient = clientHooks.useCreate();
  const quickAdd = clientHooks.useQuickAddWalkIn();

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'status', 'type']);
  const { q: search, status, type: clientType } = filters.values;

  const [adding, setAdding] = useState<'full' | 'walk-in' | null>(null);
  const [wizard, setWizard] = useState(false); // The step-by-step Add client wizard (full screen)
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('clients');

  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('clients');

  // Counts, loaded only when something shows them: Client Jobs on the cards and the table's Jobs column;
  // active work orders for the table's Active orders column
  const jobs = clientJobHooks.useList({ enabled: view === 'cards' || (view === 'table' && table.isShown('jobs')) });
  const activeOrders = workOrderHooks.useActive({ enabled: view === 'table' && table.isShown('orders') });
  const jobCounts = useMemo(() => (jobs.data ? countByClient(jobs.data) : undefined), [jobs.data]);
  const orderCounts = useMemo(() => (activeOrders.data ? countByClient(activeOrders.data) : undefined), [activeOrders.data]);
  const columns = tableColumns(
    (client) => (jobCounts ? (jobCounts.get(client.id) ?? 0) : undefined),
    (client) => (orderCounts ? (orderCounts.get(client.id) ?? 0) : undefined),
  );

  const summary = [
    search && `“${search}”`,
    clientType && clientTypeLabel(clientType as ClientType),
    status && clientStatusLabel(status as ClientStatus),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (client: Client) =>
    matchesSearch(search, client.name, client.email, client.phone) &&
    (!status || client.status === status) &&
    (!clientType || client.clientType === clientType);
  const empty = <EmptyState icon={Building2} title="No clients yet" message="Add a client with the + button at the top." />;
  const noMatchMessage = 'No clients match your search or filters.';

  // New clients start with just the basics; the rest is filled in on their page
  const handleAdd = async (details: DetailsValues) => {
    let created;
    try {
      created = await createClient.mutateAsync({ ...details, phone: '', email: '', address: {} });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add their contact info, contacts and jobs below.`);
    navigate(`/clients/${created.id}`);
  };

  // Walk-in: name + phone only, with a "General" Client Job ready for work orders
  const handleWalkIn = async (values: WalkInValues) => {
    let created;
    try {
      created = await quickAdd.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added as a walk-in`);
    navigate(`/clients/${created.client.id}`);
  };

  return (
    <Page
      title="Clients"
      icon={Building2}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          {/* + opens a menu: a full new client or a quick walk-in. While a form shows, + closes it. */}
          {adding ? (
            <IconButton icon={Plus} label="Close the form" active onClick={() => setAdding(null)} />
          ) : (
            <MenuButton
              icon={Plus}
              label="Add client"
              menuLabel="Add"
              options={[
                { key: 'full', label: 'New client', icon: Building2, onSelect: () => setAdding('full') },
                { key: 'walk-in', label: 'Walk-in', icon: Footprints, onSelect: () => setAdding('walk-in') },
                { key: 'wizard', label: 'Client wizard', icon: WandSparkles, onSelect: () => setWizard(true) },
              ]}
            />
          )}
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
      {adding === 'full' && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New client</p>
            <DetailsForm
              initial={{ name: '', clientType: 'residential', status: 'prospect' }}
              hideStatus
              onSubmit={handleAdd}
              onCancel={() => setAdding(null)}
              submitLabel="Add client"
              submitting={createClient.isPending}
            />
          </div>
        </Panel>
      )}

      {adding === 'walk-in' && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">Quick add walk-in</p>
            <WalkInForm onSubmit={handleWalkIn} onCancel={() => setAdding(null)} submitting={quickAdd.isPending} />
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
            <Input
              compact
              type="search"
              placeholder="Name, email or phone…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={CLIENT_TYPE_OPTIONS} value={clientType} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={CLIENT_STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={clients}
          getKey={(client) => client.id}
          columns={table.visible(columns)}
          rowLink={(client) => `/clients/${client.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={clients}
          getKey={(client) => client.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(client) =>
            view === 'tiles' ? (
              <Tile
                to={`/clients/${client.id}`}
                title={client.name}
                subtitle={clientTypeLabel(client.clientType)}
                avatar={<Avatar name={client.name} />}
                badge={<Badge tone={CLIENT_STATUS_TONES[client.status]}>{clientStatusLabel(client.status)}</Badge>}
              />
            ) : (
              <Card
                client={client}
                jobCount={jobCounts ? (jobCounts.get(client.id) ?? 0) : undefined}
                expanded={expandedId === client.id}
                onToggle={() => setExpandedId((current) => (current === client.id ? null : client.id))}
              />
            )
          }
        />
      )}

      {wizard && <ClientWizard onClose={() => setWizard(false)} />}
    </Page>
  );
}

// Count per client, from records that store a clientId
function countByClient(records: { clientId?: string | null }[] = []): Map<string, number> {
  const counts = new Map<string, number>();
  for (const record of records) if (record.clientId) counts.set(record.clientId, (counts.get(record.clientId) ?? 0) + 1);
  return counts;
}

// Table view (desktop only): a row opens the client. Name, type, the counts and status can be sorted.
// Jobs = all its Client Jobs; Active orders = work orders not handed back yet (undefined while loading).
function tableColumns(jobCount: (client: Client) => number | undefined, orderCount: (client: Client) => number | undefined): TableColumn<Client>[] {
  return [
    ...BASE_COLUMNS.slice(0, -1),
    {
      key: 'jobs',
      header: 'Jobs',
      className: 'text-center',
      sortValue: (client) => jobCount(client) ?? 0,
      render: (client) => <CountCell count={jobCount(client)} to={`/client-jobs?client=${client.id}`} />,
    },
    {
      key: 'orders',
      header: 'Active orders',
      className: 'text-center whitespace-nowrap',
      sortValue: (client) => orderCount(client) ?? 0,
      render: (client) => <CountCell count={orderCount(client)} to={`/work-orders?client=${client.id}&status=active`} />,
    },
    ...BASE_COLUMNS.slice(-1),
  ];
}

const BASE_COLUMNS: TableColumn<Client>[] = [
  {
    key: 'name',
    header: 'Name',
    sortValue: (client) => client.name,
    render: (client) => (
      <div className="flex items-center gap-2">
        <Avatar name={client.name} size="sm" />
        <span className="font-medium text-white">{client.name}</span>
      </div>
    ),
  },
  { key: 'type', header: 'Type', sortValue: (client) => clientTypeLabel(client.clientType), render: (client) => clientTypeLabel(client.clientType) },
  {
    key: 'phone',
    header: 'Phone',
    className: 'whitespace-nowrap',
    render: (client) => client.phone || <span className="text-muted-300">No phone</span>,
  },
  { key: 'email', header: 'Email', render: (client) => client.email || <span className="text-muted-300">No email</span> },
  {
    key: 'status',
    header: 'Status',
    sortValue: (client) => clientStatusLabel(client.status),
    render: (client) => <Badge tone={CLIENT_STATUS_TONES[client.status]}>{clientStatusLabel(client.status)}</Badge>,
  },
];
