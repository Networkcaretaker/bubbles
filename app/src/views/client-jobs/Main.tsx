import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { Panel, Tile } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { formatIcon } from '../../functions/shared_functions';
import type { ClientJob, ClientJobStatus } from '../../types/client_job_interface';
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

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('client-jobs');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);

  // Active work orders per job, for the cards' Work Orders button (loaded only in cards view)
  const activeOrders = workOrderHooks.useActive({ enabled: view === 'cards' });
  const orderCounts = useMemo(() => {
    if (!activeOrders.data) return undefined;
    const counts = new Map<string, number>();
    for (const order of activeOrders.data) counts.set(order.clientJobId, (counts.get(order.clientJobId) ?? 0) + 1);
    return counts;
  }, [activeOrders.data]);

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
    setAdding(false);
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

  return (
    <Page
      title="Client Jobs"
      icon={Briefcase}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add client job" active={adding} onClick={() => setAdding(!adding)} />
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
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add client job"
              submitting={createJob.isPending}
            />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <FilterPanel onClear={filters.clear} canClear={filters.active}>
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
          columns={tableColumns(clientName)}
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

// Table view (desktop only): a row opens the job; the client is a link of its own
function tableColumns(clientName: (job: ClientJob) => string | undefined): TableColumn<ClientJob>[] {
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
          <Link to={`/clients/${job.clientId}`} className="hover:text-accent-300 hover:underline">
            {name}
          </Link>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (job) => clientJobStatusLabel(job.status),
      render: (job) => <JobStatusBadge job={job} />,
    },
  ];
}
