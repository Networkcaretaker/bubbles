import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Check, MapPin } from 'lucide-react';
import { AppPage } from '../../components/apps/Touch';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { itemHooks } from '../../hooks/catalogHooks';
import { itemLineName, totalsByItem } from '../../functions/batch_functions';
import {
  formatDueDate,
  logisticsLabel,
  statusSteps,
  WORK_ORDER_STATUS_TONES,
  workOrderName,
  workOrderNumber,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';
import type { WorkOrder } from '../../types/work_order_interface';

const formatDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

// /client-app/{clientId}/tracker/{orderId}, or …/jobs/{jobId}/orders/{orderId} (James, 2026-12-13): one order for
// the client. Its details, a progress bar of its status steps (which depend on collection / delivery), and the items
// counted, added up across its batches. Nothing about the batches themselves. More details to come.
export default function ClientTrackerOrder() {
  const { clientId, jobId, orderId } = useParams<{ clientId: string; jobId?: string; orderId: string }>();
  const { data: client } = clientHooks.useOne(clientId);
  const { data: order, isLoading, error, refetch } = workOrderHooks.useOne(orderId);
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  // Opened from the Laundry Tracker, or from a job's orders in Client Jobs
  const back = jobId ? `/client-app/${clientId}/jobs/${jobId}` : `/client-app/${clientId}/tracker`;

  return (
    <AppPage
      title={order ? workOrderName(job, client?.name) : 'Laundry Tracker'}
      icon={MapPin}
      back={back}
      subtitle={order && <p className="truncate text-xs font-medium text-accent-300">{workOrderNumber(order)}</p>}
    >
      {isLoading ? (
        <LoadingState />
      ) : error || !order || order.clientId !== clientId ? (
        <ErrorState message={error?.message ?? 'Order not found.'} onRetry={() => refetch()} />
      ) : (
        <>
          <StatusProgress order={order} />
          <Section title="Order">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-300">Order</dt>
              <dd className="text-white">{workOrderNumber(order)}</dd>
              <dt className="text-muted-300">Status</dt>
              <dd>
                <Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>
              </dd>
              <dt className="text-muted-300">Handover</dt>
              <dd className="text-white">{logisticsLabel(order.logistics)}</dd>
              {order.dateReceived && (
                <>
                  <dt className="text-muted-300">Received</dt>
                  <dd className="text-white">{formatDateTime(order.dateReceived)}</dd>
                </>
              )}
              {order.dueDate && (
                <>
                  <dt className="text-muted-300">Due</dt>
                  <dd className="text-white">{formatDueDate(order.dueDate)}</dd>
                </>
              )}
              {order.dateReady && (
                <>
                  <dt className="text-muted-300">Ready</dt>
                  <dd className="text-white">{formatDateTime(order.dateReady)}</dd>
                </>
              )}
              {order.dateHandedOver && (
                <>
                  <dt className="text-muted-300">Handed over</dt>
                  <dd className="text-white">{formatDateTime(order.dateHandedOver)}</dd>
                </>
              )}
              {!!order.bagsCount && (
                <>
                  <dt className="text-muted-300">Bags</dt>
                  <dd className="text-white">{order.bagsCount}</dd>
                </>
              )}
            </dl>
          </Section>
          <ItemsCounted orderId={order.id} />
        </>
      )}
    </AppPage>
  );
}

// The order's steps as a bar: done steps filled, the current one highlighted, then the rest
function StatusProgress({ order }: { order: WorkOrder }) {
  const steps = statusSteps(order.logistics);
  const at = steps.indexOf(order.status);

  return (
    <Section title="Progress">
      <div className="flex gap-1">
        {steps.map((step, index) => (
          <div key={step} className={`h-3 flex-1 rounded-full ${index < at ? 'bg-success-500' : index === at ? 'bg-accent-400' : 'bg-brand-800'}`} />
        ))}
      </div>
      <div className="mt-2 flex gap-1">
        {steps.map((step, index) => (
          <div
            key={step}
            className={`flex flex-1 items-start justify-center gap-1 text-center text-xs ${index < at ? 'text-success-300' : index === at ? 'font-bold text-white' : 'text-muted-300'}`}
          >
            {index < at && <Check className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />}
            <span>{workOrderStatusLabel(step)}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

// Every item counted so far, per item and size, across all the order's batches
function ItemsCounted({ orderId }: { orderId: string }) {
  const { data: batches = [], isLoading } = batchHooks.useForWorkOrder(orderId);
  const { data: items = [] } = itemHooks.useList();

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const rows = useMemo(
    () =>
      totalsByItem(batches.flatMap((batch) => batch.itemLines ?? []))
        .filter((row) => row.quantity > 0)
        .map((row) => ({ ...row, name: itemLineName(row, itemById) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [batches, itemById],
  );
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);

  return (
    <Section title="Items counted">
      {isLoading ? (
        <LoadingState />
      ) : !rows.length ? (
        <p className="text-sm text-muted-300">Nothing counted yet. Items show here once we’ve counted them in.</p>
      ) : (
        <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
          {rows.map((row) => (
            <div key={`${row.itemId}|${row.size ?? ''}`} className="contents">
              <span className="min-w-0 truncate text-white">{row.name}</span>
              <span className="text-right font-bold text-white">{row.quantity}</span>
            </div>
          ))}
          <span className="border-t border-brand-800 pt-1.5 font-bold text-white">Total</span>
          <span className="border-t border-brand-800 pt-1.5 text-right font-bold text-white">{total}</span>
        </div>
      )}
    </Section>
  );
}
