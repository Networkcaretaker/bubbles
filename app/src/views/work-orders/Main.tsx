import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { labelFrom } from '../../functions/shared_functions';
import { matchesSearch } from '../../lib/search';
import { STATUS_FILTER_OPTIONS, bagLabels, matchesStatusFilter, workOrderName, workOrderNumber, workOrderReference } from '../../functions/work_order_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { NewWorkOrderForm } from './Form';
import type { NewWorkOrderValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const orders = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const createOrder = workOrderHooks.useCreate();
  const quickAdd = clientHooks.useQuickAddWalkIn();
  const copyFrom = batchHooks.useCopyFrom();
  const queryClient = useQueryClient();

  // Client, Client Job and quote pages open the form with ?new=1&clientId=…&clientJobId=…(&quoteId=…)
  const [searchParams, setSearchParams] = useSearchParams();
  const [adding, setAdding] = useState(searchParams.has('new'));
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filters live in the address and stay applied when the panel closes; they show under the title.
  // A Client Job card's Work Orders button opens /work-orders?job={id}&status=active.
  const filters = useUrlFilters(['q', 'status', 'client', 'job']);
  const { q: search, status, client: clientFilter, job: jobFilter } = filters.values;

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
    // "Active (not handed back)" reads as just "Active" under the title
    status && labelFrom(STATUS_FILTER_OPTIONS, status).replace(/ \(.*\)$/, ''),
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
        dateReceived: received ? new Date().toISOString() : null,
        dateReady: null,
        dateHandedOver: null,
        bagsCount: values.bagsCount,
        itemsCount: null,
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

  return (
    <Page
      title="Work Orders"
      icon={ClipboardList}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="New work order" active={adding} onClick={() => (adding ? closeForm() : setAdding(true))} />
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
        <FilterPanel onClear={filters.clear} canClear={filters.active}>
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
            <Select compact placeholder="All" options={STATUS_FILTER_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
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

      {!adding && (
        <DataList
          query={orders}
          getKey={(order) => order.id}
          filter={(order) =>
            matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name, ...bagLabelsFor(order)) &&
            matchesStatusFilter(order, status) &&
            (!clientFilter || order.clientId === clientFilter) &&
            (!jobFilter || order.clientJobId === jobFilter)
          }
          empty={<EmptyState icon={ClipboardList} title="No work orders yet" message="Create one with the + button at the top." />}
          noMatchMessage="No work orders match your search or filters."
          renderItem={(order) => (
            <Card
              order={order}
              clientName={clientNames.get(order.clientId)}
              clientJob={jobById.get(order.clientJobId)}
              expanded={expandedId === order.id}
              onToggle={() => setExpandedId((current) => (current === order.id ? null : order.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
