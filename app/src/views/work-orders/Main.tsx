import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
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
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  // Search also finds a bag label, e.g. "Villa Sol 2/3"
  const bagLabelsFor = (order: WorkOrder) => bagLabels(workOrderName(jobById.get(order.clientJobId), clientNames.get(order.clientId)), order.bagsCount);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setStatus('');
      setClientFilter('');
    }
    setShowFilter(!showFilter);
  };

  const closeForm = () => {
    setAdding(false);
    if (searchParams.has('new')) setSearchParams({}, { replace: true });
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
      actions={
        <>
          <IconButton icon={Plus} label="New work order" active={adding} onClick={() => (adding ? closeForm() : setAdding(true))} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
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
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input
                type="search"
                placeholder="Number, reference, client or client job…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <FieldRow>
              <Field label="Status">
                <Select placeholder="All" options={STATUS_FILTER_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
              </Field>
              <Field label="Client">
                <Select
                  placeholder="All clients"
                  options={clients.map((client) => ({ value: client.id, label: client.name }))}
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      {!adding && (
        <DataList
          query={orders}
          getKey={(order) => order.id}
          filter={(order) =>
            matchesSearch(search, workOrderNumber(order), order.reference, clientNames.get(order.clientId), jobById.get(order.clientJobId)?.name, ...bagLabelsFor(order)) &&
            matchesStatusFilter(order, status) &&
            (!clientFilter || order.clientId === clientFilter)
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
