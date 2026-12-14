import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Handshake } from 'lucide-react';
import { WorkOnly } from '../../../components/apps/WorkOnly';
import { AppPage } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { outsourcingHooks } from '../../../hooks/outsourcingHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, itemCount } from '../../../functions/batch_functions';
import { isOpenOutsourcing, isOverdueBack, shortText } from '../../../functions/outsourcing_functions';
import { plural } from '../../../functions/shared_functions';
import { formatDueDate, workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { matchesSearch } from '../../../lib/search';
import type { Batch } from '../../../types/batch_interface';
import { BatchCard } from '../inspection/Parts';
import { GroupTitle, SearchBox } from '../records/Parts';

// /laundry-app/{staffId}/outsourcing (James, 2026-12-14): batches To vendor, waiting to go, and At vendor, with who has
// them and when they're due back (soonest first, so overdue ones are at the top). A To vendor batch opens its page in
// Inspection (as from Inspection → Outsource), to send it; an At vendor one opens its own page, to check it back in.
export default function AppOutsourcing() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const toVendor = batchHooks.useWithStatus('to-vendor');
  const atVendor = batchHooks.useWithStatus('at-vendor');
  const records = outsourcingHooks.useList();
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const [search, setSearch] = useState('');

  const recordFor = useMemo(() => new Map((records.data ?? []).filter(isOpenOutsourcing).map((record) => [record.batchId, record])), [records.data]);
  const vendorNames = useMemo(() => new Map(vendors.map((vendor) => [vendor.id, vendor.name])), [vendors]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);

  const describe = (batch: Batch) => {
    const record = recordFor.get(batch.id);
    const order = orderById.get(batch.workOrderId);
    return {
      record,
      name: workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId)),
      number: order ? workOrderNumber(order) : '',
      vendor: record ? (vendorNames.get(record.vendorId) ?? 'Deleted vendor') : '',
    };
  };
  const matches = (batch: Batch) => {
    const { name, number, vendor } = describe(batch);
    return matchesSearch(search, batchLabel(batch), name, number, vendor, clientNames.get(batch.clientId));
  };
  // To vendor: the day it's due to go; At vendor: the day it's due back
  const dayOf = (batch: Batch, field: 'goingOutDate' | 'expectedBackDate') => recordFor.get(batch.id)?.[field] || '9999';
  const going = (toVendor.data ?? []).filter(matches).sort((a, b) => dayOf(a, 'goingOutDate').localeCompare(dayOf(b, 'goingOutDate')));
  const out = (atVendor.data ?? []).filter(matches).sort((a, b) => dayOf(a, 'expectedBackDate').localeCompare(dayOf(b, 'expectedBackDate')));

  const card = (batch: Batch) => {
    const { record, name, number, vendor } = describe(batch);
    const isOut = batch.status === 'at-vendor';
    const overdue = Boolean(record && isOverdueBack(record));
    const when = !record
      ? isOut
        ? ''
        : 'choose the vendor'
      : isOut
        ? shortText(record) || (record.expectedBackDate ? `back by ${formatDueDate(record.expectedBackDate)}` : '')
        : record.goingOutDate
          ? `going ${formatDueDate(record.goingOutDate)}`
          : '';
    return (
      <WorkOnly key={batch.id}>
        <BatchCard
          to={isOut ? `${base}/outsourcing/${batch.id}` : `${base}/inspection/continue/${batch.workOrderId}/batch/${batch.id}?from=outsourcing`}
          label={`${batchLabel(batch)} · ${name}`}
          detail={[vendor, when, number, plural(itemCount(batch.itemLines ?? []), 'item')].filter(Boolean).join(' · ')}
          badge={<Badge tone={overdue ? 'danger' : BATCH_STATUS_TONES[batch.status]}>{overdue ? 'Overdue back' : batchStatusLabel(batch.status)}</Badge>}
        />
      </WorkOnly>
    );
  };

  const queries = [toVendor, atVendor, records];
  const error = queries.find((query) => query.error)?.error;
  const total = (toVendor.data ?? []).length + (atVendor.data ?? []).length;

  return (
    <AppPage title="Outsourcing" icon={Handshake} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Batches going to vendors, and coming back</p>}>
      {total > 0 && <SearchBox value={search} onChange={setSearch} placeholder="Search batch, client, vendor or WO number…" />}
      {queries.some((query) => query.isLoading) ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => queries.forEach((query) => query.refetch())} />
      ) : !going.length && !out.length ? (
        <EmptyState icon={Handshake} title={search ? 'No batches match your search' : 'Nothing to send, and nothing at a vendor'} />
      ) : (
        <>
          {going.length > 0 && (
            <div className="flex flex-col gap-3">
              <GroupTitle title="To vendor" count={going.length} />
              {going.map(card)}
            </div>
          )}
          {out.length > 0 && (
            <div className="flex flex-col gap-3">
              <GroupTitle title="At vendor" count={out.length} />
              {out.map(card)}
            </div>
          )}
        </>
      )}
    </AppPage>
  );
}
