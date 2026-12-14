import { useMemo } from 'react';
import type { Batch } from '../../types/batch_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { Section } from '../../components/ui/Card';
import { batchLabel } from '../../functions/batch_functions';
import { sentItemsText } from '../../functions/outsourcing_functions';
import { itemHooks } from '../../hooks/catalogHooks';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import { RecordRow } from '../outsourcing/RecordRow';

// What this order has sent to vendors, now and before, and what went (James, 2026-12-14). Hidden when nothing has.
export default function OutsourcingSection({ order, batches }: { order: WorkOrder; batches: Batch[] }) {
  const { data: records = [] } = outsourcingHooks.useForWorkOrder(order.id);
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  if (!records.length) return null;

  return (
    <Section title={`Outsourcing (${records.length})`}>
      {records.map((record) => {
        const batch = batches.find((entry) => entry.id === record.batchId);
        const vendor = vendors.find((entry) => entry.id === record.vendorId)?.name ?? 'Deleted vendor';
        return <RecordRow key={record.id} record={record} title={`${batch ? batchLabel(batch) : 'Batch'} · ${vendor}`} subtitle={sentItemsText(record, itemById)} />;
      })}
    </Section>
  );
}
