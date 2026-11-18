import { useMemo, useState } from 'react';
import { Layers, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { BATCH_FILTER_OPTIONS, batchLabel, formatWaiting, matchesBatchFilter, waitingFor } from '../../functions/batch_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { batchHooks } from '../../hooks/batchHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import Card from './Card';

// Every batch, active ones (not ready) by default. Batches are added on their work order's page.
export default function Main() {
  const batches = batchHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const toggleFilter = () => {
    // Closing the filter puts it back to the default (active batches)
    if (showFilter) {
      setSearch('');
      setStatus('active');
    }
    setShowFilter(!showFilter);
  };

  return (
    <Page title="Batches" icon={Layers} actions={<IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}>
      {showFilter && (
        <Panel>
          <FieldRow>
            <Field label="Search">
              <Input type="search" placeholder="Batch, work order, client or job…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
            </Field>
            <Field label="Status">
              <Select placeholder="All" options={BATCH_FILTER_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
            </Field>
          </FieldRow>
        </Panel>
      )}

      <DataList
        query={batches}
        getKey={(batch) => batch.id}
        filter={(batch) => {
          const order = orderById.get(batch.workOrderId);
          const name = workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId));
          return matchesBatchFilter(batch, status) && matchesSearch(search, batchLabel(batch), name, clientNames.get(batch.clientId), order ? workOrderNumber(order) : '', batch.tag);
        }}
        empty={<EmptyState icon={Layers} title="No batches yet" message="Batches are added on a work order's page, when its laundry is sorted." />}
        noMatchMessage={status === 'active' && !search ? 'No active batches. Everything is ready.' : 'No batches match your search or filters.'}
        renderItem={(batch) => {
          const order = orderById.get(batch.workOrderId);
          return (
            <Card
              batch={batch}
              orderLabel={order ? workOrderNumber(order) : undefined}
              bagsCount={order?.bagsCount}
              name={workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId))}
              clientJob={jobById.get(batch.clientJobId)}
              waiting={batch.parentBatchId ? '' : formatWaiting(waitingFor(batch, batches.data ?? []))}
              expanded={expandedId === batch.id}
              onToggle={() => setExpandedId((current) => (current === batch.id ? null : batch.id))}
            />
          );
        }}
      />
    </Page>
  );
}
