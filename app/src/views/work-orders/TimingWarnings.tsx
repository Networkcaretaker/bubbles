import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { timingWarnings } from '../../functions/timing_functions';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { vendorHooks } from '../../hooks/vendorHooks';

interface TimingWarningsProps {
  order: Pick<WorkOrder, 'dueDate' | 'status'>;
  batches: Pick<Batch, 'status' | 'itemLines' | 'services'>[];
  title?: string;
}

// "Might not be ready in time": hang-dry items and outsourced services close to the due day. Nothing when all's well.
export function TimingWarnings({ order, batches, title = 'Might not be ready in time' }: TimingWarningsProps) {
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const { data: vendors = [] } = vendorHooks.useList();

  const warnings = useMemo(
    () =>
      timingWarnings(
        order,
        batches,
        new Map(items.map((item) => [item.id, item])),
        new Map(services.map((service) => [service.id, service])),
        new Map(vendors.map((vendor) => [vendor.id, vendor])),
      ),
    [order, batches, items, services, vendors],
  );

  if (warnings.length === 0) return null;
  return (
    <div role="status" className="rounded-xl border border-warning-400 bg-warning-900/40 p-3 text-sm text-warning-100">
      <p className="flex items-center gap-2 font-bold">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> {title}
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-6">
        {warnings.map((warning) => (
          <li key={warning}>{warning}</li>
        ))}
      </ul>
    </div>
  );
}
