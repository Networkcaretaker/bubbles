import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layers, ListOrdered, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { Tile } from '../../components/ui/Card';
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
import { matchesSearch } from '../../lib/search';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { labelFrom } from '../../functions/shared_functions';
import {
  BATCH_FILTER_OPTIONS,
  BATCH_STATUS_TONES,
  batchColourLabel,
  batchLabel,
  batchStatusLabel,
  formatBags,
  formatBatchSize,
  formatWaiting,
  itemCount,
  matchesBatchFilter,
  waitingFor,
} from '../../functions/batch_functions';
import type { Batch } from '../../types/batch_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { batchHooks } from '../../hooks/batchHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import Card from './Card';
import { WaitingBadge } from './WaitingBadge';
import { JobIcon } from '../client-jobs/Card';

// Status choices. With no status in the address the list shows active batches (the default); "all" shows every one.
const ALL = 'all';
const STATUS_CHOICES = [
  { value: '', label: 'Active (not ready)' },
  { value: ALL, label: 'All' },
  ...BATCH_FILTER_OPTIONS.filter((option) => option.value !== 'active'),
];

// Every batch, active ones (not ready) by default. Batches are added on their work order's page.
// A work order's Batches button opens /batches?order={id}&status=all.
export default function Main() {
  const navigate = useNavigate();
  const batches = batchHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'status', 'order']);
  const { q: search, status, order: orderFilter } = filters.values;
  const statusFilter = status === ALL ? '' : status || 'active'; // For matchesBatchFilter: '' = all

  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('batches');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('batches');

  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const orderLabel = (orderId: string) => {
    const order = orderById.get(orderId);
    if (!order) return 'Work order';
    return `${workOrderNumber(order)} · ${workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId))}`;
  };

  // Only work orders that have batches, newest number first
  const orderOptions = [...new Set((batches.data ?? []).map((batch) => batch.workOrderId))]
    .map((id) => ({ value: id, label: orderLabel(id) }))
    .sort((a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }));

  const summary = [
    search && `“${search}”`,
    // The default (active) isn't shown; "Active (not ready)" style labels read as just the first word
    status && (status === ALL ? 'All statuses' : labelFrom(STATUS_CHOICES, status).replace(/ \(.*\)$/, '')),
    orderFilter && orderLabel(orderFilter),
  ].filter((part): part is string => Boolean(part));

  const nameOf = (batch: Batch) => workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId));
  // Main batches only: whether some of its items are away in sub-batches
  const waitingText = (batch: Batch) => (batch.parentBatchId ? '' : formatWaiting(waitingFor(batch, batches.data ?? [])));

  const listFilter = (batch: Batch) => {
    const order = orderById.get(batch.workOrderId);
    return (
      matchesBatchFilter(batch, statusFilter) &&
      (!orderFilter || batch.workOrderId === orderFilter) &&
      matchesSearch(search, batchLabel(batch), nameOf(batch), clientNames.get(batch.clientId), order ? workOrderNumber(order) : '', batch.tag)
    );
  };
  const empty = <EmptyState icon={Layers} title="No batches yet" message="Batches are added on a work order's page, when its laundry is sorted." />;
  const noMatchMessage = !filters.active ? 'No active batches. Everything is ready.' : 'No batches match your search or filters.';
  const columns = tableColumns(
    nameOf,
    (batch) => orderById.get(batch.workOrderId),
    (batch) => clientNames.get(batch.clientId),
    waitingText,
  );

  return (
    <Page
      title="Batches"
      icon={Layers}
      subtitle={<FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          {/* The packing queue (James, 2026-12-11) */}
          <IconButton icon={ListOrdered} label="Packing queue" onClick={() => navigate('/batches/packing-queue')} />
          <ViewSwitcher view={view} views={views} onChange={setView} />
          <IconButton
            icon={Search}
            label="Search and filter"
            active={showFilter}
            dot={filters.active && !showFilter}
            onClick={() => setShowFilter(!showFilter)}
          />
        </>
      }
    >
      {showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input
              compact
              type="search"
              placeholder="Batch, work order, client or job…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Status">
            <Select compact options={STATUS_CHOICES} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
          <FilterField label="Work order">
            <Select compact placeholder="All work orders" options={orderOptions} value={orderFilter} onChange={(e) => filters.set('order', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {view === 'table' && (
        <DataTable
          query={batches}
          getKey={(batch) => batch.id}
          columns={table.visible(columns)}
          rowLink={(batch) => `/batches/${batch.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {view !== 'table' && (
        <DataList
          query={batches}
          getKey={(batch) => batch.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(batch) => {
            const order = orderById.get(batch.workOrderId);
            return view === 'tiles' ? (
              <Tile
                to={`/batches/${batch.id}`}
                title={batchLabel(batch)}
                subtitle={nameOf(batch)}
                avatar={<JobIcon job={{ jobType: jobById.get(batch.clientJobId)?.jobType ?? 'residential' }} />}
                badge={<Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>}
              />
            ) : (
              <Card
                batch={batch}
                orderLabel={order ? workOrderNumber(order) : undefined}
                bagsCount={order?.bagsCount}
                name={nameOf(batch)}
                clientJob={jobById.get(batch.clientJobId)}
                waiting={waitingText(batch)}
                expanded={expandedId === batch.id}
                onToggle={() => setExpandedId((current) => (current === batch.id ? null : batch.id))}
              />
            );
          }}
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the batch; the work order and client are links of their own.
function tableColumns(
  name: (batch: Batch) => string,
  order: (batch: Batch) => WorkOrder | undefined,
  clientName: (batch: Batch) => string | undefined,
  waiting: (batch: Batch) => string,
): TableColumn<Batch>[] {
  return [
    {
      key: 'batch',
      header: 'Batch',
      sortValue: (batch) => batchLabel(batch),
      render: (batch) => <span className="font-medium text-white">{batchLabel(batch)}</span>,
    },
    { key: 'name', header: 'Client job', sortValue: (batch) => name(batch), render: (batch) => name(batch) },
    {
      key: 'order',
      header: 'Work order',
      className: 'whitespace-nowrap',
      sortValue: (batch) => {
        const found = order(batch);
        return found ? workOrderNumber(found) : undefined;
      },
      render: (batch) => {
        const found = order(batch);
        if (!found) return <span className="text-muted-300">–</span>;
        return (
          <Link to={`/work-orders/${found.id}`} className={`-mx-2 ${cellLinkClass}`}>
            {workOrderNumber(found)}
          </Link>
        );
      },
    },
    {
      key: 'client',
      header: 'Client',
      sortValue: (batch) => clientName(batch),
      render: (batch) => {
        const client = clientName(batch);
        if (!client) return <span className="text-muted-300">Unknown client</span>;
        return (
          <Link to={`/clients/${batch.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
            {client}
          </Link>
        );
      },
    },
    {
      key: 'items',
      header: 'Items',
      className: 'text-center',
      sortValue: (batch) => itemCount(batch.itemLines ?? []),
      render: (batch) => <CountCell count={itemCount(batch.itemLines ?? [])} />,
    },
    {
      key: 'bags',
      header: 'Bags',
      className: 'whitespace-nowrap',
      render: (batch) =>
        batch.bagNumbers?.length ? formatBags(batch.bagNumbers, order(batch)?.bagsCount) : <span className="text-muted-300">–</span>,
    },
    {
      key: 'size',
      header: 'Size',
      className: 'whitespace-nowrap',
      render: (batch) => formatBatchSize(batch) || <span className="text-muted-300">–</span>,
    },
    {
      key: 'colour',
      header: 'Colour',
      sortValue: (batch) => (batch.colour ? batchColourLabel(batch.colour) : undefined),
      render: (batch) => (batch.colour ? batchColourLabel(batch.colour) : <span className="text-muted-300">–</span>),
    },
    { key: 'tag', header: 'Tag', sortValue: (batch) => batch.tag, render: (batch) => batch.tag || <span className="text-muted-300">–</span> },
    {
      key: 'status',
      header: 'Status',
      sortValue: (batch) => batchStatusLabel(batch.status),
      render: (batch) => (
        <span className="flex flex-wrap items-center gap-1">
          <Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>
          <WaitingBadge text={waiting(batch)} short />
        </span>
      ),
    },
  ];
}
