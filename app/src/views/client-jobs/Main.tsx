import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { formatIcon } from '../../functions/shared_functions';
import type { ClientJob } from '../../types/client_job_interface';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { CLIENT_JOB_STATUS_OPTIONS, JOB_TYPE_OPTIONS, clientJobStatusLabel, jobTypeName } from '../../functions/client_functions';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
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

  // A client card's Client Jobs button opens this list as /client-jobs?client={id}: the filter starts on that client
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedClient = searchParams.get('client') ?? '';

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(Boolean(linkedClient));
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState(linkedClient);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('client-jobs');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setClientFilter('');
      setTypeFilter('');
      setStatusFilter('');
      if (searchParams.has('client')) setSearchParams({}, { replace: true });
    }
    setShowFilter(!showFilter);
  };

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
      actions={
        <>
          <IconButton icon={Plus} label="Add client job" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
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
        <Panel>
          <div className="space-y-3">
            <FieldRow>
              <Field label="Search">
                <Input
                  type="search"
                  placeholder="Name, client or notes…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus
                />
              </Field>
              <Field label="Client">
                <Select
                  placeholder="All clients"
                  options={[
                    { value: NO_CLIENT, label: 'No client' },
                    ...clients.map((client) => ({ value: client.id, label: client.name })),
                  ]}
                  value={clientFilter}
                  onChange={(e) => {
                    setClientFilter(e.target.value);
                    if (searchParams.has('client')) setSearchParams({}, { replace: true });
                  }}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field label="Type">
                <Select placeholder="All" options={JOB_TYPE_OPTIONS} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} />
              </Field>
              <Field label="Status">
                <Select
                  placeholder="All"
                  options={CLIENT_JOB_STATUS_OPTIONS}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                />
              </Field>
            </FieldRow>
          </div>
        </Panel>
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
