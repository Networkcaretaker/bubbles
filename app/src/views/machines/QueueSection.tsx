import { useMemo } from 'react';
import type { Equipment } from '../../types/equipment_interface';
import type { Batch } from '../../types/batch_interface';
import { Section } from '../../components/ui/Card';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { queueKindOf } from '../../functions/equipment_functions';
import { itemCount, machineQueue } from '../../functions/batch_functions';
import { runningByEquipment } from '../../functions/process_step_functions';
import { plural } from '../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../functions/work_order_functions';
import { QueuePanel } from './QueuePanel';

// A washer's, dryer's or iron's queue on its own page (Setup → Equipment → a machine, James 2026-12-11): the same
// panel as on the Machines page. Nothing for other equipment.
export function QueueSection({ machine }: { machine: Equipment }) {
  const kind = queueKindOf(machine.type);
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: batches = [] } = batchHooks.useActive();
  const { data: running = [] } = processStepHooks.useRunning();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();

  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const step = useMemo(() => runningByEquipment(running).get(machine.id), [running, machine.id]);

  if (!kind) return null;
  // "WO-0165 · Babiana · 2 loads · Cotton 60"
  const describe = (batch: Batch) => {
    const order = orderById.get(batch.workOrderId);
    return [
      order && workOrderNumber(order),
      workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId)),
      batch.queue && kind !== 'iron' ? plural(batch.queue.loads, 'load') : plural(itemCount(batch.itemLines ?? []), 'item'),
      batch.queue?.machineProgram,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const queued = machineQueue(batches, machine.id, kind).length;

  return (
    <Section title={`Queue${queued ? ` (${queued})` : ''}`}>
      <QueuePanel
        machine={machine}
        kind={kind}
        machines={equipment.filter((other) => queueKindOf(other.type) === kind)}
        batches={batches}
        step={step}
        describe={describe}
      />
    </Section>
  );
}
