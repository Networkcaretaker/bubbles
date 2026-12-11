import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { Panel, Tile } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { CountCell, DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { formatIcon, labelFrom } from '../../functions/shared_functions';
import { matchesSearch } from '../../lib/search';
import {
  STATUS_FILTER_OPTIONS,
  WORK_ORDER_STATUS_TONES,
  bagLabels,
  dueState,
  formatDueDate,
  logisticsLabel,
  matchesStatusFilter,
  workOrderName,
  workOrderNumber,
  workOrderReference,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { useCurrentUserRef } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { DueBadge } from './DueBadge';
import { JobIcon } from '../client-jobs/Card';
import { NewWorkOrderForm } from './Form';
import type { NewWorkOrderValues } from './Form';

// Status choices. With no status in the address the list shows active work orders (the default); "all" shows every one.
const ALL = 'all';
const STATUS_CHOICES = [
  { value: '', label: 'Active (not handed back)' },
  { value: ALL, label: 'All' },
  ...STATUS_FILTER_OPTIONS.filter((option) => option.value !== 'active'),
];

export default function Main() {
  const navigate = useNavigate();
  const orders = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const createOrder = workOrderHooks.useCreate();
  const quickAdd = clientHooks.useQuickAddWalkIn();
  const me = useCurrentUserRef(); // A drop-off now is received by the signed-in user
  const copyFrom = batchHooks.useCopyFrom();
  const queryClient = useQueryClient();

  // Client, Client Job and quote pages open the form with ?new=1&clientId=…&clientJobId=…(&quoteId=…)
  const [searchParams, setSearchParams] = useSearchParams();
  const [adding, setAdding] = useState(searchParams.has('new'));
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('work-orders');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('work-orders');

  // Batches per work order, for the cards' Batches button and the table's Batches column (loaded only then)
  const batches = batchHooks.useList({ enabled: view === 'cards' || (view === 'table' && table.isShown('batches')) });
  const batchCounts = useMemo(() => {
    if (!batches.data) return undefined;
    const counts = new Map<string, number>();
    for (const batch of batches.data) counts.set(batch.workOrderId, (counts.get(batch.workOrderId) ?? 0) + 1);
    return counts;
  }, [batches.data]);

  // Filters live in the address and stay applied when the panel closes; they show under the title.
  // A Client Job card's Work Orders button opens /work-orders?job={id} (active by default).
  const filters = useUrlFilters(['q', 'status', 'client', 'job']);
  const { q: search, status, client: clientFilter, job: jobFilter } = filters.values;
  const statusFilter = status === ALL ? '' : status || 'active'; // For matchesStatusFilter: '' = all

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  // The Job list follows the Client filter; with no client chosen, each job also shows its client's name
  const jobOptions = clientJobs
    .filter((job) => !clientFilter || job.clientId === clientFilter)
    .map((job) => ({
      value: job.id,
      label: clientFilter || !job.clientId ? job.name : `${job.name} · ${clientNames.get(job.clientId) ?? ''}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // Picking another client drops a job that belongs to a different client
  const setClientFilter = (clientId: string) => {
    const job = jobFilter ? jobById.get(jobFilter) : undefined;
    const dropJob = Boolean(clientId && job && job.clientId !== clientId);
    filters.setMany(dropJob ? { client: clientId, job: '' } : { client: clientId });
  };

  const summary = [
    search && `“${search}”`,
    // The default (active) isn't shown; "Active (not handed back)" style labels read as just the first word
    status && (status === ALL ? 'All statuses' : labelFrom(STATUS_CHOICES, status).replace(/ \(.*\)$/, '')),
    clientFilter && (clientNames.get(clientFilter) ?? 'Client'),
    jobFilter && (jobById.get(jobFilter)?.name ?? 'Client job'),
  ].filter((part): part is string => Boolean(part));

  // Search also finds a bag label, e.g. "Villa Sol 2/3"
  const bagLabelsFor = (order: WorkOrder) => bagLabels(workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId)), order.bagsCount);

  // Closing the form drops only the form's own address values, so the filters stay
  const closeForm = () => {
    setAdding(false);
    if (searchParams.has('new'))
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          ['new', 'clientId', 'clientJobId', 'quoteId'].forEach((key) => next.delete(key));
          return next;
        },
        { replace: true },
      );
  };

  const handleAdd = async (values: NewWorkOrderValues) => {
    let created;
    try {
      // A walk-in is added first (client + "General" job), then the order is booked against it
      let clientId: string, clientJob: ClientJob, clientName: string;
      if (values.client.kind === 'walk-in') {
        const added = await quickAdd.mutateAsync({ name: values.client.name, phone: values.client.phone });
        clientId = added.client.id;
        clientJob = added.job;
        clientName = added.client.name;
      } else {
        clientId = values.client.clientId;
        clientJob = values.client.job;
        clientName = clientNames.get(clientId) ?? '';
      }
      const received = values.arrival === 'drop-off';
      created = await createOrder.mutateAsync({
        reference: workOrderReference(workOrderName(clientJob, clientName)),
        clientId,
        clientJobId: clientJob.id,
        status: received ? 'received' : 'scheduled',
        logistics: values.logistics,
        dueDate: values.dueDate,
        arrivalDate: values.arrivalDate,
        dateReceived: received ? new Date().toISOString() : null,
        dateReady: null,
        dateHandedOver: null,
        bagsCount: values.bagsCount,
        itemsCount: values.itemsCount,
        receivedBy: received ? me : null,
        serviceIds: [],
        ...(values.quoteId ? { quoteId: values.quoteId } : {}),
      });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`Work order ${workOrderNumber(created)} created${values.quoteId ? ' from the quote' : ''}`);
    // Started from a quote: a one-off quote is now linked to it. A Pending job / Prospect client is now Active (8h).
    if (values.quoteId) queryClient.invalidateQueries({ queryKey: ['quotes'] });
    if (values.client.kind === 'existing') {
      queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    }
    // Starting from a previous order: copy its batches. If that fails the order still exists, and the copy can be
    // tried again from its page.
    if (values.copyFromId) {
      try {
        const batches = await copyFrom.mutateAsync({ targetOrderId: created.id, sourceOrderId: values.copyFromId });
        toast.success(`${batches.length} ${batches.length === 1 ? 'batch' : 'batches'} copied. Confirm or change the counts.`);
      } catch {
        // The error message is shown automatically
      }
    }
    navigate(`/work-orders/${created.id}`);
  };

  const listFilter = (order: WorkOrder) =>
    matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name, ...bagLabelsFor(order)) &&
    matchesStatusFilter(order, statusFilter) &&
    (!clientFilter || order.clientId === clientFilter) &&
    (!jobFilter || order.clientJobId === jobFilter);
  const empty = <EmptyState icon={ClipboardList} title="No work orders yet" message="Create one with the + button at the top." />;
  const noMatchMessage = !filters.active ? 'No active work orders. Everything has been handed back.' : 'No work orders match your search or filters.';
  const columns = tableColumns(
    (order) => workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId)),
    (order) => jobById.get(order.clientJobId),
    (order) => clientNames.get(order.clientId),
    (order) => (batchCounts ? (batchCounts.get(order.id) ?? 0) : undefined),
  );

  return (
    <Page
      title="Work Orders"
      icon={ClipboardList}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="New work order" active={adding} onClick={() => (adding ? closeForm() : setAdding(true))} />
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
            <p className="text-lg font-bold text-white">New work order</p>
            <NewWorkOrderForm
              clients={clients}
              initialClientId={searchParams.get('clientId') ?? undefined}
              initialClientJobId={searchParams.get('clientJobId') ?? undefined}
              initialQuoteId={searchParams.get('quoteId') ?? undefined}
              onSubmit={handleAdd}
              onCancel={closeForm}
              submitting={quickAdd.isPending || createOrder.isPending || copyFrom.isPending}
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
              placeholder="Number, reference, client or job…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Status">
            <Select compact options={STATUS_CHOICES} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
          <FilterField label="Client">
            <Select
              compact
              placeholder="All clients"
              options={clients.map((client) => ({ value: client.id, label: client.name }))}
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
            />
          </FilterField>
          <FilterField label="Client job">
            <Select compact placeholder="All jobs" options={jobOptions} value={jobFilter} onChange={(e) => filters.set('job', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={orders}
          getKey={(order) => order.id}
          columns={table.visible(columns)}
          rowLink={(order) => `/work-orders/${order.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={orders}
          getKey={(order) => order.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(order) =>
            view === 'tiles' ? (
              <Tile
                to={`/work-orders/${order.id}`}
                overline={clientNames.get(order.clientId)}
                title={workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}
                subtitle={workOrderNumber(order)}
                avatar={<JobIcon job={{ jobType: jobById.get(order.clientJobId)?.jobType ?? 'residential' }} />}
                badge={<Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>}
              />
            ) : (
              <Card
                order={order}
                clientName={clientNames.get(order.clientId)}
                clientJob={jobById.get(order.clientJobId)}
                batchCount={batchCounts ? (batchCounts.get(order.id) ?? 0) : undefined}
                expanded={expandedId === order.id}
                onToggle={() => setExpandedId((current) => (current === order.id ? null : order.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the work order; the client and the batch count are links of their own.
// Due, number, the counts and status can be sorted.
function tableColumns(
  name: (order: WorkOrder) => string,
  job: (order: WorkOrder) => ClientJob | undefined,
  clientName: (order: WorkOrder) => string | undefined,
  batchCount: (order: WorkOrder) => number | undefined,
): TableColumn<WorkOrder>[] {
  return [
    {
      key: 'name',
      header: 'Work order',
      sortValue: (order) => name(order),
      render: (order) => (
        <div className="flex items-center gap-2">
          <span className="text-lg leading-none">{formatIcon(job(order)?.jobType ?? 'residential')}</span>
          <span className="font-medium text-white">{name(order)}</span>
        </div>
      ),
    },
    {
      key: 'number',
      header: 'Number',
      className: 'whitespace-nowrap',
      sortValue: (order) => workOrderNumber(order),
      render: (order) => workOrderNumber(order),
    },
    {
      key: 'client',
      header: 'Client',
      sortValue: (order) => clientName(order),
      render: (order) => {
        const client = clientName(order);
        if (!client) return <span className="text-muted-300">Unknown client</span>;
        return (
          <Link to={`/clients/${order.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
            {client}
          </Link>
        );
      },
    },
    {
      key: 'due',
      header: 'Due',
      className: 'whitespace-nowrap',
      sortValue: (order) => order.dueDate,
      render: (order) => (
        <span className="flex items-center gap-2">
          {formatDueDate(order.dueDate)} <DueBadge state={dueState(order)} />
        </span>
      ),
    },
    {
      key: 'logistics',
      header: 'Logistics',
      sortValue: (order) => logisticsLabel(order.logistics),
      render: (order) => (order.logistics === 'none' ? <span className="text-muted-300">–</span> : logisticsLabel(order.logistics)),
    },
    {
      key: 'bags',
      header: 'Bags',
      className: 'text-center',
      sortValue: (order) => order.bagsCount ?? 0,
      render: (order) => <CountCell count={order.bagsCount ?? 0} />,
    },
    {
      key: 'batches',
      header: 'Batches',
      className: 'text-center',
      sortValue: (order) => batchCount(order) ?? 0,
      render: (order) => <CountCell count={batchCount(order)} to={`/batches?order=${order.id}&status=all`} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (order) => workOrderStatusLabel(order.status),
      render: (order) => <Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>,
    },
  ];
}
