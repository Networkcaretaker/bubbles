import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Plus, X } from 'lucide-react';
import { Select } from '../../components/ui/Form';
import { previousOrderLabel } from '../../functions/work_order_functions';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import type { WorkOrder } from '../../types/work_order_interface';
import type { ClientJob } from '../../types/client_job_interface';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { ErrorState, Spinner } from '../../components/ui/States';
import { plural } from '../../functions/shared_functions';
import { BATCH_STATUS_TONES, batchCategories, batchLabel, batchStatusLabel, formatBatchSize, formatBags, formatCategories, formatWaiting, itemCount, missingSize, missingSizeText, subBatchReasonLabel, waitingFor } from '../../functions/batch_functions';
import { WaitingBadge } from '../batches/WaitingBadge';
import { batchHooks } from '../../hooks/batchHooks';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { IVA_RATE, batchCharges, chargesTotal } from '../../functions/pricing_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { toast } from '../../stores/toastStore';
import { BatchDetailsForm } from '../batches/Form';
import type { BatchDetailsValues } from '../batches/Form';

interface BatchesSectionProps {
  order: WorkOrder;
  clientJob?: ClientJob;
  name: string; // What the order is called, e.g. "Villa Sol", for bag labels
}

// The work order's batches (how its laundry is processed). Adding the first one moves a Received order to
// Processing; when every batch is Ready the order becomes Ready.
export default function BatchesSection({ order, clientJob, name }: BatchesSectionProps) {
  const navigate = useNavigate();
  const linked = batchHooks.useForWorkOrder(order.id);
  const createBatch = batchHooks.useCreate();
  const { data: items = [] } = itemHooks.useList();
  const [adding, setAdding] = useState(false);
  const [makingPerBag, setMakingPerBag] = useState(false);

  const { data: services = [] } = serviceHooks.useList();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const batches = linked.data ?? []; // B1 first, each followed by its sub-batches
  // Price preview (Phase 8c): each batch's charges from the catalogue, and the order's total
  const chargesByBatch = new Map(batches.map((batch) => [batch.id, batchCharges(batch, itemById, serviceById)]));
  const orderTotal = chargesTotal([...chargesByBatch.values()].flat());
  const mainCount = batches.filter((batch) => !batch.parentBatchId).length;
  const bagsCount = order.bagsCount ?? 0;
  const handedOver = order.status === 'collected' || order.status === 'delivered';

  const add = async (values: BatchDetailsValues) => {
    let created;
    try {
      created = await createBatch.mutateAsync({ workOrderId: order.id, ...values, loads: null, weightKg: null });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${batchLabel(created)} added`);
    setAdding(false);
    navigate(`/batches/${created.id}`);
  };

  // Copy a previous order of the same job: its batches, with last time's counts to confirm
  const { data: jobOrders = [] } = workOrderHooks.useForClientJob(batches.length === 0 && !linked.isLoading ? order.clientJobId : undefined);
  const previousOrders = jobOrders.filter((previous) => previous.id !== order.id);
  const copyFrom = batchHooks.useCopyFrom();
  const [copySourceId, setCopySourceId] = useState('');

  const copy = async () => {
    try {
      const copied = await copyFrom.mutateAsync({ targetOrderId: order.id, sourceOrderId: copySourceId });
      toast.success(`${copied.length} ${copied.length === 1 ? 'batch' : 'batches'} copied. Confirm or change the counts.`);
      setCopySourceId('');
    } catch {
      // The error message is shown automatically
    }
  };

  // The Client Job keeps bags separate: one batch per bag, named after it
  const makeOnePerBag = async () => {
    setMakingPerBag(true);
    try {
      for (let bag = 1; bag <= bagsCount; bag++) {
        await createBatch.mutateAsync({ workOrderId: order.id, name: `Bag ${bag}/${bagsCount}`, bagNumbers: [bag], colour: null, tag: '', loads: null, weightKg: null });
      }
      toast.success(`${bagsCount} ${bagsCount === 1 ? 'batch' : 'batches'} added, one per bag`);
    } catch {
      // The error message is shown automatically
    } finally {
      setMakingPerBag(false);
    }
  };

  return (
    <Section
      title={`Batches${mainCount ? ` (${mainCount})` : ''}`}
      actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'Add batch'} active={adding} onClick={() => setAdding(!adding)} disabled={handedOver} />}
    >
      {adding && (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <BatchDetailsForm
            initial={{ name: '', bagNumbers: [], colour: null, tag: '' }}
            bagsCount={order.bagsCount}
            bagName={name}
            onSubmit={add}
            onCancel={() => setAdding(false)}
            submitLabel="Add batch"
            submitting={createBatch.isPending}
          />
        </div>
      )}

      {linked.isLoading && <Spinner className="h-5 w-5" />}
      {linked.error && <ErrorState message={linked.error.message} onRetry={() => linked.refetch()} />}

      {!linked.isLoading && !linked.error && batches.length === 0 && !adding && (
        <>
          <p className="text-muted-300">
            {order.status === 'scheduled' ? 'Batches are made once the laundry arrives.' : 'No batches yet. Sort the laundry and use + to add each batch.'}
          </p>
          {clientJob?.keepBagsSeparate && bagsCount > 0 && order.status !== 'scheduled' && (
            <Button variant="secondary" onClick={makeOnePerBag} loading={makingPerBag}>
              {clientJob.name} keeps bags separate: make one batch per bag ({bagsCount})
            </Button>
          )}
          {/* Start from a previous order of the same job */}
          {previousOrders.length > 0 && !handedOver && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                className="min-w-0 flex-1"
                placeholder="Copy batches from a previous order…"
                options={previousOrders.map((previous) => ({ value: previous.id, label: previousOrderLabel(previous) }))}
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                aria-label="Previous order to copy from"
              />
              <Button variant="secondary" onClick={copy} loading={copyFrom.isPending} disabled={!copySourceId}>
                <Copy className="h-4 w-4" /> Copy
              </Button>
            </div>
          )}
        </>
      )}

      {batches.map((batch) => {
        const lines = batch.itemLines ?? [];
        const details = [
          batch.reason ? subBatchReasonLabel(batch.reason) : '',
          plural(itemCount(lines), 'item'),
          missingSize(batch).length ? `⚠ ${missingSizeText(missingSize(batch)).toLowerCase()}` : formatBatchSize(batch),
          formatCategories(batchCategories(lines, itemById)),
          batch.bagNumbers?.length ? `bags ${formatBags(batch.bagNumbers, order.bagsCount)}` : '',
        ].filter(Boolean);
        // Sub-batches sit indented under their main batch; rejoined ones are faded (history)
        const sub = Boolean(batch.parentBatchId);
        const batchCharge = chargesByBatch.get(batch.id) ?? [];
        const batchTotal = batchCharge.length ? chargesTotal(batchCharge) : null;
        return (
          <Link
            key={batch.id}
            to={`/batches/${batch.id}`}
            className={`flex items-center justify-between gap-2 border-l-2 pl-3 hover:text-accent-300 ${sub ? 'ml-4 border-accent-600' : 'border-accent-400'} ${batch.status === 'rejoined' ? 'opacity-60' : ''}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{batchLabel(batch)}</span>
              <span className="block truncate text-xs text-muted-300">{details.join(' · ')}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>
              {!sub && <WaitingBadge text={formatWaiting(waitingFor(batch, batches))} short />}
              {batchTotal && (batchTotal.net > 0 || batchTotal.unpriced > 0) && (
                <span className={`text-xs ${batchTotal.unpriced ? 'text-warning-300' : 'text-accent-200'}`}>
                  {formatEuro(batchTotal.net)}
                  {batchTotal.unpriced > 0 && ' ⚠'}
                </span>
              )}
            </span>
          </Link>
        );
      })}

      {/* The order's total from the batches' price previews: without IVA, IVA 21%, total */}
      {(orderTotal.net > 0 || orderTotal.unpriced > 0) && (
        <div className="space-y-0.5 border-t border-accent-500/30 pt-2 text-sm">
          <p className="flex justify-between gap-2">
            <span className="text-muted-300">Total without IVA (preview)</span>
            <span className="font-bold">{formatEuro(orderTotal.net)}</span>
          </p>
          <p className="flex justify-between gap-2">
            <span className="text-muted-300">IVA {Math.round(IVA_RATE * 100)}%</span>
            <span>{formatEuro(orderTotal.iva)}</span>
          </p>
          <p className="flex justify-between gap-2">
            <span className="text-muted-300">Total</span>
            <span className="text-base font-bold text-white">{formatEuro(orderTotal.total)}</span>
          </p>
          {orderTotal.unpriced > 0 && (
            <p className="text-xs text-warning-300">⚠ {plural(orderTotal.unpriced, 'charge')} not priced yet (no price, loads or weight missing): open the batches marked ⚠</p>
          )}
        </div>
      )}
    </Section>
  );
}
