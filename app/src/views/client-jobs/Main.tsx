import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { Panel, Tile } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { CountCell, DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useTableColumns } from '../../hooks/useTableColumns';
import { formatIcon } from '../../functions/shared_functions';
import type { ClientJob, ClientJobStatus } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { isActiveWorkOrder } from '../../functions/work_order_functions';
import type { JobType } from '../../types/client_interface';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { CLIENT_JOB_STATUS_OPTIONS, JOB_TYPE_OPTIONS, clientJobStatusLabel, jobTypeName } from '../../functions/client_functions';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { toast } from '../../stores/toastStore';
import Card, { JobIcon, JobStatusBadge } from './Card';
import Form from './Form';
import type { ClientJobFormValues } from './Form';
import { notesText } from '../../functions/note_functions';

const NO_CLIENT = '__none';

export default function Main() {
  const jobs = clientJobHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const createJob = clientJobHooks.useCreate();

  // Filters live in the address and stay applied when the panel closes. A client card's Client Jobs button
  // opens /client-jobs?client={id}: the list arrives filtered, with the client's name under the title.
  const filters = useUrlFilters(['q', 'client', 'type', 'status']);
  const { q: search, client: clientFilter, type: typeFilter, status: statusFilter } = filters.values;

  // ?new=1(&clientId=…) opens the add form, with that client chosen (e.g. from the Add client wizard)
  const [searchParams, setSearchParams] = useSearchParams();
  const newForClient = searchParams.get('clientId') ?? undefined;
  const [adding, setAdding] = useState(searchParams.has('new'));
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('client-jobs');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('client-jobs');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);

  // Work order counts per job, loaded only when a view shows them. Cards: active orders only (a lighter read).
  // Table: every order, so it can show both active and total (only while one of those columns is shown).
  const activeOrders = workOrderHooks.useActive({ enabled: view === 'cards' });
  const allOrders = workOrderHooks.useList({ enabled: view === 'table' && (table.isShown('active') || table.isShown('total')) });
  const orderCounts = useMemo(() => (activeOrders.data ? countByJob(activeOrders.data) : undefined), [activeOrders.data]);
  const tableCounts = useMemo(
    () =>
      allOrders.data
        ? { active: countByJob(allOrders.data.filter(isActiveWorkOrder)), total: countByJob(allOrders.data) }
        : undefined,
    [allOrders.data],
  );

  // The applied filters in words, for the line under the title
  const summary = [
    search && `“${search}”`,
    clientFilter && (clientFilter === NO_CLIENT ? 'No client' : (clientNames.get(clientFilter) ?? 'Client')),
    typeFilter && jobTypeName(typeFilter as JobType),
    statusFilter && clientJobStatusLabel(statusFilter as ClientJobStatus),
  ].filter((part): part is string => Boolean(part));

  const handleAdd = async (values: ClientJobFormValues) => {
    try {
      await createJob.mutateAsync({ ...values, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    closeForm();
  };

  // Closing the form drops only the form's own address values, so the filters stay
  const closeForm = () => {
    setAdding(false);
    if (searchParams.has('new'))
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          ['new', 'clientId'].forEach((key) => next.delete(key));
          return next;
        },
        { replace: true },
      );
  };

  const matchesClient = (clientId?: string | null) =>
    !clientFilter || (clientFilter === NO_CLIENT ? !clientId : clientId === clientFilter);

  const clientName = (job: ClientJob) => (job.clientId ? clientNames.get(job.clientId) : undefined);
  const listFilter = (job: ClientJob) =>
    matchesSearch(search, job.name, notesText(job.notes), clientNames.get(job.clientId ?? '')) &&
    matchesClient(job.clientId) &&
    (!typeFilter || job.jobType === typeFilter) &&
    (!statusFilter || job.status === statusFilter);
  const empty = (
    <EmptyState icon={Briefcase} title="No client jobs yet" message="Add yachts, properties and other jobs here or from a client's page." />
  );
  const noMatchMessage = 'No client jobs match your search or filters.';

  const columns = tableColumns(
    clientName,
    (job) => (tableCounts ? (tableCounts.active.get(job.id) ?? 0) : undefined),
    (job) => (tableCounts ? (tableCounts.total.get(job.id) ?? 0) : undefined),
  );

  return (
    <Page
      title="Client Jobs"
      icon={Briefcase}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add client job" active={adding} onClick={() => (adding ? closeForm() : setAdding(true))} />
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
            <p className="text-lg font-bold text-white">New client job</p>
            <Form
              clients={clients}
              initial={newForClient ? { clientId: newForClient } : undefined}
              onSubmit={handleAdd}
              onCancel={closeForm}
              submitLabel="Add client job"
              submitting={createJob.isPending}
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
          <FilterField label="Search">
            <Input
              compact
              type="search"
              placeholder="Name, client or notes…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Client">
            <Select
              compact
              placeholder="All clients"
              options={[
                { value: NO_CLIENT, label: 'No client' },
                ...clients.map((client) => ({ value: client.id, label: client.name })),
              ]}
              value={clientFilter}
              onChange={(e) => filters.set('client', e.target.value)}
            />
          </FilterField>
          <FilterField label="Type">
            <Select
              compact
              placeholder="All"
              options={JOB_TYPE_OPTIONS}
              value={typeFilter}
              onChange={(e) => filters.set('type', e.target.value)}
            />
          </FilterField>
          <FilterField label="Status">
            <Select
              compact
              placeholder="All"
              options={CLIENT_JOB_STATUS_OPTIONS}
              value={statusFilter}
              onChange={(e) => filters.set('status', e.target.value)}
            />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={jobs}
          getKey={(job) => job.id}
          columns={table.visible(columns)}
          rowLink={(job) => `/client-jobs/${job.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={jobs}
          getKey={(job) => job.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(job) =>
            view === 'tiles' ? (
              <Tile
                to={`/client-jobs/${job.id}`}
                title={job.name}
                subtitle={clientName(job) ?? 'No client'}
                avatar={<JobIcon job={job} />}
                badge={<JobStatusBadge job={job} />}
              />
            ) : (
              <Card
                job={job}
                clientName={clientName(job)}
                activeOrders={orderCounts ? (orderCounts.get(job.id) ?? 0) : undefined}
                expanded={expandedId === job.id}
                onToggle={() => setExpandedId((current) => (current === job.id ? null : job.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Work orders per Client Job
function countByJob(orders: WorkOrder[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const order of orders) counts.set(order.clientJobId, (counts.get(order.clientJobId) ?? 0) + 1);
  return counts;
}

// Table view (desktop only): a row opens the job; the client is a link of its own.
// Active orders = not handed back yet; Total = every order (both undefined while loading).
function tableColumns(
  clientName: (job: ClientJob) => string | undefined,
  activeCount: (job: ClientJob) => number | undefined,
  totalCount: (job: ClientJob) => number | undefined,
): TableColumn<ClientJob>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (job) => job.name,
      render: (job) => (
        <div className="flex items-center gap-2">
          <span className="text-lg leading-none">{formatIcon(job.jobType)}</span>
          <span className="font-medium text-white">{job.name}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortValue: (job) => jobTypeName(job.jobType), render: (job) => jobTypeName(job.jobType) },
    {
      key: 'client',
      header: 'Client',
      sortValue: (job) => clientName(job),
      render: (job) => {
        const name = clientName(job);
        if (!name || !job.clientId) return <span className="text-muted-300">No client</span>;
        return (
          <Link to={`/clients/${job.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
            {name}
          </Link>
        );
      },
    },
    {
      key: 'active',
      header: 'Active orders',
      className: 'text-center whitespace-nowrap',
      sortValue: (job) => activeCount(job) ?? 0,
      render: (job) => <CountCell count={activeCount(job)} to={`/work-orders?job=${job.id}&status=active`} />,
    },
    {
      key: 'total',
      header: 'Total orders',
      className: 'text-center whitespace-nowrap',
      sortValue: (job) => totalCount(job) ?? 0,
      render: (job) => <CountCell count={totalCount(job)} to={`/work-orders?job=${job.id}`} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (job) => clientJobStatusLabel(job.status),
      render: (job) => <JobStatusBadge job={job} />,
    },
  ];
}
