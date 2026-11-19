import { useMemo, useState } from 'react';
import { Section } from '../../components/ui/Card';
import { Select } from '../../components/ui/Form';
import { ErrorState, Spinner } from '../../components/ui/States';
import { isOpenOutsourcing } from '../../functions/outsourcing_functions';
import { batchLabel } from '../../functions/batch_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { RecordRow } from './RecordRow';

// On the vendor page: what's with them now, and (on request) everything sent before
export default function VendorOutsourcingSection({ vendorId }: { vendorId: string }) {
  const records = outsourcingHooks.useForVendor(vendorId);
  const { data: batches = [] } = batchHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const [show, setShow] = useState<'active' | 'all'>('active');

  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const all = records.data ?? [];
  const open = all.filter(isOpenOutsourcing);
  const shown = show === 'active' ? open : all;

  return (
    <Section title={`Outsourcing${open.length ? ` (${open.length} active)` : ''}`}>
      {all.length > 0 && (
        <Select
          options={[
            { value: 'active', label: 'Active (not checked in)' },
            { value: 'all', label: `Everything sent (${all.length})` },
          ]}
          value={show}
          onChange={(e) => setShow(e.target.value as 'active' | 'all')}
          aria-label="Show"
        />
      )}
      {records.isLoading && <Spinner className="h-5 w-5" />}
      {records.error && <ErrorState message={records.error.message} onRetry={() => records.refetch()} />}
      {!records.isLoading && all.length === 0 && <p className="text-muted-300">Nothing sent to this vendor yet.</p>}
      {all.length > 0 && shown.length === 0 && <p className="text-muted-300">Nothing with them at the moment.</p>}
      {shown.map((record) => {
        const batch = batchById.get(record.batchId);
        const order = orderById.get(record.workOrderId);
        return (
          <RecordRow
            key={record.id}
            record={record}
            title={`${batch ? batchLabel(batch) : 'Batch'} · ${workOrderName(jobById.get(record.clientJobId), clientNames.get(record.clientId))}`}
            subtitle={[order ? workOrderNumber(order) : '', record.vendorReference ? `ref ${record.vendorReference}` : ''].filter(Boolean).join(' · ')}
          />
        );
      })}
    </Section>
  );
}
