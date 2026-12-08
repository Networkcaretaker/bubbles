import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowDown, ArrowRightLeft, ArrowUp, CircleStop, Play, WashingMachine } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { equipmentHooks } from '../../../hooks/equipmentHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { batchLabel, itemCount, machineQueue } from '../../../functions/batch_functions';
import { expectedEnd, formatStepTime, runningByEquipment } from '../../../functions/process_step_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch } from '../../../types/batch_interface';
import type { Equipment } from '../../../types/equipment_interface';
import type { ProcessStep } from '../../../types/process_step_interface';
import { SquareButton } from '../inspection/Parts';

// Laundry app → Washing → Machines (James, 2026-12-08): each washer with what's running and its queue. The queue's
// order can be changed (up / down) and a batch moved to another washer. Start starts the batch at the top of the
// queue as a wash step (machine, cycle, recipe and products from its queue; the staff member as who did it): it moves
// to Washing. Finish finishes the machine's running step.
export default function WashingMachines() {
  const { staffId } = useParams<{ staffId: string }>();
  const washing = `/laundry-app/${staffId}/washing`;
  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: equipment = [], isLoading, error, refetch } = equipmentHooks.useList();
  const active = batchHooks.useActive();
  const { data: running = [] } = processStepHooks.useRunning();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const startStep = processStepHooks.useStart();
  const finishStep = processStepHooks.useFinish();
  const swap = batchHooks.useSwapQueue();
  const move = batchHooks.useMoveQueue();
  const [moving, setMoving] = useState<{ batch: Batch; from: Equipment } | null>(null);

  const batches = useMemo(() => active.data ?? [], [active.data]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const runningOn = useMemo(() => runningByEquipment(running), [running]);

  // Washers in service, and any out of service that still have a queue or a step running
  const washers = equipment
    .filter((machine) => machine.type === 'washer' && (machine.status !== 'out-of-service' || runningOn.has(machine.id) || machineQueue(batches, machine.id).length > 0))
    .sort((a, b) => a.name.localeCompare(b.name));

  // "WO-0165 · Babiana · 2 loads · Cotton 60"
  const describe = (batch: Batch) => {
    const order = orderById.get(batch.workOrderId);
    return [
      order && workOrderNumber(order),
      workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId)),
      batch.queue ? plural(batch.queue.loads, 'load') : plural(itemCount(batch.itemLines ?? []), 'item'),
      batch.queue?.machineProgram,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const start = async (machine: Equipment, batch: Batch) => {
    const queue = batch.queue;
    if (!queue || !member) return;
    const startedAt = new Date().toISOString();
    const minutes = machine.programs.find((program) => program.name === queue.machineProgram)?.minutes ?? null;
    try {
      await startStep.mutateAsync({
        type: 'wash',
        equipmentIds: [machine.id],
        machineProgram: queue.machineProgram,
        washProgramId: queue.washProgramId,
        products: queue.products,
        batches: [{ batchId: batch.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '' }],
        operator: { uid: member.userId, name: member.name },
        startedAt,
        expectedEndAt: expectedEnd(startedAt, minutes),
        endedAt: null,
        note: '',
      });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${batchLabel(batch)} washing in ${machine.name}`);
  };

  const finish = async (machine: Equipment, step: ProcessStep) => {
    const names = step.batches.map((entry) => (batchById.get(entry.batchId) ? batchLabel(batchById.get(entry.batchId) as Batch) : 'a batch')).join(', ');
    const confirmed = await confirmDialog({ title: `${machine.name}: finished?`, message: `The wash of ${names} is done.`, confirmLabel: 'Finish' });
    if (!confirmed) return;
    try {
      await finishStep.mutateAsync(step.id);
    } catch {
      return;
    }
    toast.success(`${machine.name} finished`);
  };

  const reorder = async (a: Batch, b: Batch) => {
    try {
      await swap.mutateAsync({ a, b });
    } catch {
      // The error message is shown automatically
    }
  };

  const moveTo = async (target: Equipment) => {
    if (!moving) return;
    const program = moving.batch.queue?.machineProgram ?? '';
    const keeps = target.programs.some((entry) => entry.name === program);
    try {
      await move.mutateAsync({ batchId: moving.batch.id, equipmentId: target.id, machineProgram: keeps ? program : '' });
    } catch {
      return;
    }
    toast.success(`${batchLabel(moving.batch)} moved to ${target.name}${program && !keeps ? ` (choose its cycle: ${target.name} has no ${program})` : ''}`);
    setMoving(null);
  };

  const loading = isLoading || active.isLoading;
  const loadError = error ?? active.error;

  return (
    <AppPage title="Machines" icon={WashingMachine} back={washing} subtitle={<p className="truncate text-xs font-medium text-accent-300">Washers and their queues</p>}>
      {loading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorState message={loadError.message} onRetry={() => { refetch(); active.refetch(); }} />
      ) : !washers.length ? (
        <EmptyState icon={WashingMachine} title="No washers" message="Add them in the admin app (Setup → Machines)." />
      ) : (
        washers.map((machine) => {
          const step = runningOn.get(machine.id);
          const queue = machineQueue(batches, machine.id);
          const next = queue[0];
          return (
            <div key={machine.id} className="space-y-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
                  <WashingMachine className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-medium text-white">{machine.name}</p>
                  <p className="truncate text-sm text-accent-300">{queue.length ? `${queue.length} queued` : 'Nothing queued'}</p>
                </div>
                <Badge tone={machine.status === 'out-of-service' ? 'danger' : step ? 'purple' : 'success'}>
                  {machine.status === 'out-of-service' ? 'Out of service' : step ? 'Running' : 'Free'}
                </Badge>
              </div>

              {/* What's in it now */}
              {step && (
                <div className="flex items-center gap-3 rounded-2xl border border-accent-300 bg-brand-900/60 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">
                      {step.batches.map((entry) => (batchById.get(entry.batchId) ? batchLabel(batchById.get(entry.batchId) as Batch) : 'Batch')).join(', ')}
                    </p>
                    <p className="truncate text-sm text-accent-300">
                      {[step.machineProgram, `started ${formatStepTime(step.startedAt)}`, step.expectedEndAt ? `ends about ${formatStepTime(step.expectedEndAt)}` : '', step.operator.name].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <TouchButton icon={CircleStop} onClick={() => finish(machine, step)} disabled={finishStep.isPending}>
                    Finish
                  </TouchButton>
                </div>
              )}

              {/* The queue, first to go at the top */}
              {queue.map((batch, index) => (
                <div key={batch.id} className="flex items-center gap-2 rounded-2xl border border-accent-500/60 bg-brand-900/40 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-700 font-bold text-accent-100">{index + 1}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">{batchLabel(batch)}</p>
                    <p className="truncate text-sm text-accent-300">{describe(batch)}</p>
                  </div>
                  {index > 0 && (
                    <SquareButton label={`Move ${batchLabel(batch)} up`} onClick={() => reorder(batch, queue[index - 1])}>
                      <ArrowUp className="h-5 w-5" />
                    </SquareButton>
                  )}
                  {index < queue.length - 1 && (
                    <SquareButton label={`Move ${batchLabel(batch)} down`} onClick={() => reorder(batch, queue[index + 1])}>
                      <ArrowDown className="h-5 w-5" />
                    </SquareButton>
                  )}
                  <SquareButton label={`Move ${batchLabel(batch)} to another machine`} onClick={() => setMoving({ batch, from: machine })}>
                    <ArrowRightLeft className="h-5 w-5" />
                  </SquareButton>
                </div>
              ))}

              {next && (
                <TouchButton icon={Play} wide disabled={Boolean(step) || startStep.isPending || !member || machine.status === 'out-of-service'} onClick={() => start(machine, next)}>
                  {step ? `Finish first, then start ${batchLabel(next)}` : `Start ${batchLabel(next)}`}
                </TouchButton>
              )}
            </div>
          );
        })
      )}

      {moving && (
        <MoveDialog
          title={`Move ${batchLabel(moving.batch)} to…`}
          machines={washers.filter((machine) => machine.id !== moving.from.id && machine.status !== 'out-of-service')}
          queued={(id) => machineQueue(batches, id).length}
          busy={move.isPending}
          onChoose={moveTo}
          onClose={() => setMoving(null)}
        />
      )}
    </AppPage>
  );
}

// Choose the washer to move a queued batch to: it joins the end of that machine's queue
function MoveDialog({ title, machines, queued, busy, onChoose, onClose }: {
  title: string;
  machines: Equipment[];
  queued: (id: string) => number;
  busy: boolean;
  onChoose: (machine: Equipment) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900 to-brand-700 p-4">
        <p className="text-xl font-medium text-white">{title}</p>
        {machines.length ? (
          <TouchGrid>
            {machines.map((machine) => (
              <TouchCard
                key={machine.id}
                title={machine.name}
                subtitle={queued(machine.id) ? `${queued(machine.id)} queued: it goes to the end` : 'Nothing queued: it’s next'}
                icon={WashingMachine}
                disabled={busy}
                onClick={() => onChoose(machine)}
              />
            ))}
          </TouchGrid>
        ) : (
          <p className="text-accent-300">There’s no other washer in service.</p>
        )}
        <TouchButton variant="secondary" wide onClick={onClose}>
          Cancel
        </TouchButton>
      </div>
    </div>
  );
}
