import { useMemo, useState } from 'react';
import { Search, Truck } from 'lucide-react';
import type { Outsourcing } from '../../types/outsourcing_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { matchesSearch } from '../../lib/search';
import { OUTSOURCING_STATUS_OPTIONS, isOpenOutsourcing, isOverdueBack, isUnpaid } from '../../functions/outsourcing_functions';
import { batchLabel } from '../../functions/batch_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { RecordRow } from './RecordRow';

const FILTER_OPTIONS = [
  { value: 'active', label: 'Active (not checked in)' },
  { value: 'overdue', label: 'Overdue back' },
  { value: 'unpaid', label: 'Invoiced, not paid' },
  ...OUTSOURCING_STATUS_OPTIONS,
];

// Everything sent to vendors: what's overdue back, to send, at the vendor, and back waiting to be checked.
// Records are added and moved on from their batch; tapping one opens the batch.
export default function Main() {
  const records = outsourcingHooks.useList();
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: batches = [] } = batchHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [vendorFilter, setVendorFilter] = useState('');

  const vendorNames = useMemo(() => new Map(vendors.map((vendor) => [vendor.id, vendor.name])), [vendors]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const describe = (record: Outsourcing) => {
    const batch = batchById.get(record.batchId);
    const order = orderById.get(record.workOrderId);
    const name = workOrderName(jobById.get(record.clientJobId), clientNames.get(record.clientId));
    return {
      title: `${batch ? batchLabel(batch) : 'Batch'} · ${name}`,
      subtitle: [vendorNames.get(record.vendorId) ?? 'Deleted vendor', order ? workOrderNumber(order) : '', record.vendorReference ? `ref ${record.vendorReference}` : ''].filter(Boolean).join(' · '),
    };
  };

  const shown = (records.data ?? []).filter((record) => {
    const { title, subtitle } = describe(record);
    const statusOk =
      filter === '' ||
      (filter === 'active' && isOpenOutsourcing(record)) ||
      (filter === 'overdue' && isOverdueBack(record)) ||
      (filter === 'unpaid' && isUnpaid(record)) ||
      record.status === filter;
    return statusOk && (!vendorFilter || record.vendorId === vendorFilter) && matchesSearch(search, title, subtitle);
  });

  // Active view: grouped by what needs doing
  const groups: { title: string; records: Outsourcing[] }[] =
    filter === 'active'
      ? [
          { title: 'Overdue back', records: shown.filter((r) => isOverdueBack(r)) },
          { title: 'To send', records: shown.filter((r) => r.status === 'to-send') },
          { title: 'At vendor', records: shown.filter((r) => r.status === 'sent' && !isOverdueBack(r)) },
          { title: 'Back: to check', records: shown.filter((r) => r.status === 'returned') },
        ]
      : [{ title: 'Records', records: shown }];

  const toggleFilter = () => {
    if (showFilter) {
      setSearch('');
      setFilter('active');
      setVendorFilter('');
    }
    setShowFilter(!showFilter);
  };

  return (
    <Page title="Outsourcing" icon={Truck} actions={<IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}>
      {showFilter && (
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input type="search" placeholder="Batch, job, vendor, work order or reference…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
            </Field>
            <FieldRow>
              <Field label="Show">
                <Select placeholder="All" options={FILTER_OPTIONS} value={filter} onChange={(e) => setFilter(e.target.value)} />
              </Field>
              <Field label="Vendor">
                <Select placeholder="All vendors" options={vendors.map((vendor) => ({ value: vendor.id, label: vendor.name }))} value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      {records.isLoading && <LoadingState />}
      {records.error && <ErrorState message={records.error.message} onRetry={() => records.refetch()} />}
      {!records.isLoading && !records.error && (records.data ?? []).length === 0 && (
        <EmptyState icon={Truck} title="Nothing sent out yet" message="Batches with outsourced services have a Send to vendor button." />
      )}
      {!records.isLoading && (records.data ?? []).length > 0 && shown.length === 0 && (
        <p className="px-1 text-sm text-accent-100">{filter === 'active' && !search && !vendorFilter ? 'Nothing out at the moment.' : 'Nothing matches your search or filters.'}</p>
      )}

      {groups
        .filter((group) => group.records.length > 0)
        .map((group) => (
          <Section key={group.title} title={`${group.title} (${group.records.length})`}>
            {group.records.map((record) => (
              <RecordRow key={record.id} record={record} {...describe(record)} />
            ))}
          </Section>
        ))}
    </Page>
  );
}
