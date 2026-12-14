import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleCheck, Droplets, Flame, ListPlus, ListX, Package, Pencil, Play, Shirt, Sparkles, Trash2, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Batch, BatchQueue } from '../../types/batch_interface';
import type { ProcessStep, ProcessStepType } from '../../types/process_step_interface';
import type { NewStep } from '../../services/process_step_service';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { ErrorState, Spinner } from '../../components/ui/States';
import { STEP_TYPE_OPTIONS, formatMinutes, formatStepTime, isRunning, stepMinutes, stepTypeLabel } from '../../functions/process_step_functions';
import { batchLabel, batchStatusLabel, needsIroning, packingPosition, queueKindFor, readyToPack } from '../../functions/batch_functions';
import { packageCount } from '../../functions/package_functions';
import { packageHooks } from '../../hooks/packageHooks';
import { useCompletePacking } from '../../hooks/useCompletePacking';
import { formatProductAmount } from '../../functions/washing_functions';
import { processStepHooks } from '../../hooks/processStepHooks';
import { machineHooks } from '../../hooks/machineHooks';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { StepForm } from './StepForm';
import { HangDryForm } from './HangDryForm';
import { QueueForm } from './QueueForm';
import type { QueueFormValues } from './QueueForm';
import type { HangDryValues } from './HangDryForm';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { plural } from '../../functions/shared_functions';
import { hangDryEnd, loadsDried } from '../../functions/process_step_functions';

const STEP_ICONS: Record<ProcessStepType, LucideIcon> = {
  wash: Droplets,
  dry: Flame,
  'hang-dry': Wind,
  iron: Shirt,
  treatment: Sparkles,
};

// A batch's Workflow and History (James, 2026-12-11). Workflow: running steps (Finish), its queue (Start, Take out),
// Add to queue, and buttons to start the next step; starting a step moves the batch's status (wash → Washing…).
// History: every wash, dry, hang dry, iron and treatment step, running ones first, to edit or delete.
export default function HistorySection({ batch }: { batch: Batch }) {
  const history = processStepHooks.useForBatch(batch.id);
  const startStep = processStepHooks.useStart();
  const updateStep = processStepHooks.useUpdate();
  const finishStep = processStepHooks.useFinish();
  const removeStep = processStepHooks.useRemove();
  const { data: equipment = [] } = machineHooks.useInfoList();
  const { data: washPrograms = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: batches = [] } = batchHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const splitOff = batchHooks.useSplitOff();
  const removeFromQueue = batchHooks.useRemoveFromQueue();
  const addToQueue = batchHooks.useAddToQueue();
  const updateBatch = batchHooks.useUpdate();
  const { data: services = [] } = serviceHooks.useList();
  // The packing queue (James, 2026-12-11, as the Laundry app's Packing): its batches, and this batch's packages
  const { data: packingBatches = [] } = batchHooks.useWithStatus('packing');
  const { data: packageLines = [] } = packageHooks.useForBatch(batch.id);
  const { complete, busy: completing } = useCompletePacking();
  // Add to queue (James, 2026-12-11): the form is open
  const [queueing, setQueueing] = useState(false);
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  // Which form is open: a new step of a type, or editing a step
  const [form, setForm] = useState<{ type: ProcessStepType; step?: ProcessStep } | null>(null);

  const equipmentNames = useMemo(() => new Map(equipment.map((machine) => [machine.id, machine.name])), [equipment]);
  const programNames = useMemo(() => new Map(washPrograms.map((program) => [program.id, program.name])), [washPrograms]);
  const productNames = useMemo(() => new Map(products.map((product) => [product.id, product.name])), [products]);
  const batchById = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const steps = history.data ?? [];
  // Waiting in a machine's queue (James, 2026-12-07): shown first; starting that kind of step uses what was saved
  // (the packing queue isn't a process step: not shown here)
  const machineQueue =
    batch.queue && batch.queue.kind !== 'pack' && (batch.status === 'wash-queue' || batch.status === 'dry-queue' || batch.status === 'iron-queue')
      ? batch.queue
      : null;
  const queue = machineQueue as (BatchQueue & { kind: 'wash' | 'dry' | 'iron' }) | null;
  const queuedFor = (type: ProcessStepType) => (queue && queue.kind === type ? queue : null);

  const takeOffQueue = async () => {
    const confirmed = await confirmDialog({
      title: `Take ${batchLabel(batch)} out of the queue?`,
      message: `It goes back to ${batch.status === 'dry-queue' ? 'Washed' : 'Counted'}, and what was saved for the machine is cleared.`,
      confirmLabel: 'Take it out',
    });
    if (!confirmed) return;
    try {
      await removeFromQueue.mutateAsync(batch);
    } catch {
      return;
    }
    toast.success('Taken out of the queue');
  };
  const canStart = batch.status !== 'rejoined' && batch.status !== 'at-vendor' && (batch.itemLines ?? []).length > 0;
  // The queue it can join from its status (Counted → wash, Washed → dry, Ready to iron → iron), as in the Laundry app
  const queueKind = canStart && !queue ? queueKindFor(batch) : null;
  // Its status and its services don't match (James, 2026-12-11, as in the Laundry app): Ready to iron with no ironing
  // (e.g. its services changed) → Move to Dried; Dried but it needs ironing → Move to Ready to iron
  const ironing = services.length ? needsIroning(batch, new Map(services.map((service) => [service.id, service]))) : null;
  const ironingMove = ironing === false && batch.status === 'ready-to-iron' ? 'dried' : ironing === true && batch.status === 'dried' ? 'ready-to-iron' : null;
  // Packing: a Dried batch with no ironing, or an Ironed one, can join the packing queue (no machine: one queue);
  // at Packing it can be completed (Ready) or taken out (back to where it came from)
  const canPack = canStart && readyToPack(batch) && ironingMove === null && ironing !== null;
  const packing = batch.status === 'packing';
  const packingQueue = [...packingBatches].sort((a, b) => packingPosition(a) - packingPosition(b));
  const packingPlace = packingQueue.findIndex((entry) => entry.id === batch.id) + 1;
  const addToPacking = async () => {
    try {
      await addToQueue.mutateAsync({
        batchId: batch.id,
        queue: { kind: 'pack', machineId: '', machineProgram: '', washProgramId: null, products: [], loads: batch.loads && batch.loads > 0 ? batch.loads : 1, from: batch.status },
      });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${batchLabel(batch)} is in the packing queue`);
  };
  const takeOffPacking = async () => {
    const from = batch.queue?.from;
    if (!from) return;
    const confirmed = await confirmDialog({ title: `Take ${batchLabel(batch)} out of the packing queue?`, message: `It goes back to ${batchStatusLabel(from)}.`, confirmLabel: 'Take out' });
    if (!confirmed) return;
    try {
      await removeFromQueue.mutateAsync(batch);
    } catch {
      return;
    }
    toast.success(`${batchLabel(batch)} is back in ${batchStatusLabel(from)}`);
  };

  const moveForIroning = async () => {
    if (!ironingMove) return;
    try {
      await updateBatch.mutateAsync({ id: batch.id, changes: { status: ironingMove } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${batchLabel(batch)} moved to ${ironingMove === 'dried' ? 'Dried, for Packing' : 'Ready to iron'}`);
  };
  const QUEUE_WORDS = { wash: 'washing', dry: 'drying', iron: 'ironing' } as const;

  const queueUp = async (values: QueueFormValues) => {
    try {
      await addToQueue.mutateAsync({ batchId: batch.id, queue: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${batchLabel(batch)} queued for ${equipmentNames.get(values.machineId) ?? 'the machine'}`);
    setQueueing(false);
  };
  const dried = loadsDried(batch.id, steps, batch.loads);
  const hasDrySteps = steps.some((step) => step.type === 'dry');

  // Hang drying from a main batch: split the items off and start their hang dry step in one go
  const hangDry = async ({ moves, allOfIt, days, operator }: HangDryValues) => {
    const startedAt = new Date().toISOString();
    try {
      let target: Batch = batch;
      if (!allOfIt) target = await splitOff.mutateAsync({ sourceId: batch.id, moves, reason: 'hang-drying', name: 'Hang drying' });
      await startStep.mutateAsync({
        type: 'hang-dry',
        machineIds: [],
        machineProgram: '',
        washProgramId: null,
        products: [],
        batches: [{ batchId: target.id, workOrderId: target.workOrderId, tag: '' }],
        operator,
        startedAt,
        expectedEndAt: hangDryEnd(startedAt, days),
        endedAt: null,
        note: '',
      });
      toast.success(allOfIt ? `${batchLabel(batch)} hang drying` : `${batchLabel(target)} made and hang drying`);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    setForm(null);
  };

  const submit = async (values: NewStep) => {
    try {
      if (form?.step) await updateStep.mutateAsync({ id: form.step.id, changes: values });
      else await startStep.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(form?.step ? 'Step saved' : `${stepTypeLabel(values.type)} ${values.endedAt ? 'logged' : 'started'}`);
    setForm(null);
  };

  const finish = async (step: ProcessStep) => {
    try {
      await finishStep.mutateAsync(step.id);
    } catch {
      return;
    }
    toast.success(`${stepTypeLabel(step.type)} finished`);
  };

  const remove = async (step: ProcessStep) => {
    const confirmed = await confirmDialog({
      title: `Delete this ${stepTypeLabel(step.type).toLowerCase()} step?`,
      message: 'It comes off the history of every batch in it. The batches keep their current status.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeStep.mutateAsync(step.id);
    } catch {
      return;
    }
    toast.success('Step deleted');
  };

  // Running steps (wash, dry, iron…): shown in Workflow, with Finish
  const runningSteps = steps.filter(isRunning);
  const stepForm = (open: { type: ProcessStepType; step?: ProcessStep }) => (
    <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
      <p className="pb-2 font-bold text-white">
        {open.step ? `Edit ${stepTypeLabel(open.type).toLowerCase()} step` : `${stepTypeLabel(open.type)}: ${batchLabel(batch)}`}
      </p>
      <StepForm
        key={open.step?.id ?? open.type}
        type={open.type}
        initial={open.step}
        batch={batch}
        queued={open.step ? null : queuedFor(open.type)}
        onSubmit={submit}
        onCancel={() => setForm(null)}
        submitting={startStep.isPending || updateStep.isPending}
      />
    </div>
  );
  const newForm = form && !form.step ? form : null;
  const hasWorkflow = Boolean(queue || queueKind || canStart || runningSteps.length || (batch.loads && hasDrySteps) || ironingMove || canPack || packing);

  // Workflow (James, 2026-12-11): what's next for the batch (running steps to finish, its queue, Add to queue, Start
  // a step) above History, which only records what's been done
  return (
    <>
      {hasWorkflow && (
        <Section title="Workflow">
          {/* Running now: finish it */}
          {runningSteps.map((step) => {
            const Icon = STEP_ICONS[step.type];
            const machines = step.machineIds.map((id) => equipmentNames.get(id) ?? 'Deleted equipment').join(' + ');
            return (
              <div key={step.id} className="space-y-1 border-l-2 border-warning-400 pl-3">
                <p className="flex flex-wrap items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-warning-300" aria-hidden="true" />
                  <span className="font-bold">
                    {stepTypeLabel(step.type)}
                    {machines ? ` · ${machines}` : ''}
                  </span>
                  <Badge tone="warning">{step.type === 'hang-dry' ? 'Hanging' : 'Running'}</Badge>
                </p>
                <p className="text-xs text-accent-200">
                  Since {formatStepTime(step.startedAt)}
                  {step.expectedEndAt ? ` · ends about ${formatStepTime(step.expectedEndAt)}` : ''} · {step.operator.name}
                </p>
                <Button onClick={() => finish(step)} loading={finishStep.isPending && finishStep.variables === step.id} className="mt-1">
                  <Check className="h-4 w-4" /> Finish
                </Button>
              </div>
            );
          })}

          {/* Status and services don't match: one tap to move it on */}
          {ironingMove && !newForm && (
            <div className="space-y-1 border-l-2 border-warning-400 pl-3">
              <p className="text-warning-200">
                {ironingMove === 'dried'
                  ? `${batchLabel(batch)} doesn't need ironing (no in-house Ironing & Pressing service on it).`
                  : `${batchLabel(batch)} needs ironing (an in-house Ironing & Pressing service is on it).`}
              </p>
              <Button variant="secondary" icon={ironingMove === 'dried' ? Package : Shirt} onClick={moveForIroning} loading={updateBatch.isPending}>
                {ironingMove === 'dried' ? 'Move to Dried' : 'Move to Ready to iron'}
              </Button>
            </div>
          )}

          {/* Packing (James, 2026-12-11): join the packing queue; or in it, its place, Complete and Take out */}
          {canPack && !newForm && (
            <Button icon={ListPlus} onClick={addToPacking} loading={addToQueue.isPending}>
              Add to packing queue
            </Button>
          )}
          {packing && !newForm && (
            <div className="space-y-1 border-l-2 border-accent-300 pl-3">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-bold">
                  Packing queue{packingPlace ? `: ${packingPlace} of ${packingQueue.length}` : ''}
                </span>
                <Badge tone="accent">Packing</Badge>
              </div>
              <p className="text-xs text-accent-100">
                {packageCount(packageLines) ? plural(packageCount(packageLines), 'package') : 'No packages yet: add them in the Packing section'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button icon={CircleCheck} onClick={() => complete(batch, packageCount(packageLines))} loading={completing}>
                  Complete: Ready
                </Button>
                {batch.queue?.from && (
                  <Button variant="secondary" icon={ListX} onClick={takeOffPacking} loading={removeFromQueue.isPending}>
                    Take out of queue
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* In a queue: the machine, program, recipe, loads and products saved for it */}
          {queue && !newForm && (
            <div className="space-y-1 border-l-2 border-accent-300 pl-3">
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-bold">
                  {queue.kind === 'iron' ? 'Iron' : queue.kind === 'dry' ? 'Dry' : 'Wash'} queue:{' '}
                  {equipmentNames.get(queue.machineId) ?? 'Deleted machine'}
                </span>
                <Badge tone="accent">Queued</Badge>
              </div>
              <p className="text-xs text-accent-100">
                {[
                  queue.machineProgram,
                  queue.washProgramId ? (programNames.get(queue.washProgramId) ?? 'Deleted recipe') : '',
                  queue.kind === 'iron' ? '' : plural(queue.loads, 'load'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {queue.products.length > 0 && (
                <p className="text-xs text-muted-300">{queue.products.map((entry) => formatProductAmount(entry, productNames)).join(', ')}</p>
              )}
              <p className="text-xs text-muted-300">
                Queued {formatStepTime(queue.queuedAt)}
                {queue.queuedBy ? ` by ${queue.queuedBy.name}` : ''}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button icon={Play} onClick={() => setForm({ type: queue.kind })}>
                  Start {queue.kind === 'iron' ? 'ironing' : queue.kind === 'dry' ? 'dry' : 'wash'}
                </Button>
                <Button variant="secondary" icon={ListX} onClick={takeOffQueue} loading={removeFromQueue.isPending}>
                  Take out of queue
                </Button>
              </div>
            </div>
          )}

          {/* Add to the washing, drying or ironing queue (James, 2026-12-11) */}
          {queueKind && !newForm && !queueing && (
            <Button icon={ListPlus} onClick={() => setQueueing(true)}>
              Add to {QUEUE_WORDS[queueKind]} queue
            </Button>
          )}
          {queueKind && queueing && !newForm && (
            <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
              <p className="pb-2 font-bold text-white">
                Add to {QUEUE_WORDS[queueKind]} queue: {batchLabel(batch)}
              </p>
              <QueueForm batch={batch} kind={queueKind} onSubmit={queueUp} onCancel={() => setQueueing(false)} submitting={addToQueue.isPending} />
            </div>
          )}

          {/* Start the next step */}
          {canStart && !newForm && !queueing && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {STEP_TYPE_OPTIONS.map((option) => {
                const Icon = STEP_ICONS[option.value];
                return (
                  <Button key={option.value} variant="secondary" onClick={() => setForm({ type: option.value })}>
                    <Icon className="h-4 w-4" /> {option.label}
                  </Button>
                );
              })}
            </div>
          )}

          {/* Drying progress: batches dry in smaller loads than they were washed in */}
          {batch.loads && hasDrySteps && (
            <p className={dried >= batch.loads ? 'text-success-300' : 'text-accent-100'}>
              Dried {Math.min(dried, batch.loads)} of {plural(batch.loads, 'load')}
              {dried < batch.loads ? ` · ${plural(batch.loads - dried, 'load')} to go` : ''}
            </p>
          )}

          {newForm && newForm.type === 'hang-dry' && !batch.parentBatchId ? (
            <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
              <p className="pb-2 font-bold text-white">Hang dry items: {batchLabel(batch)}</p>
              <HangDryForm
                batch={batch}
                items={itemById}
                onSubmit={hangDry}
                onCancel={() => setForm(null)}
                submitting={splitOff.isPending || startStep.isPending}
              />
            </div>
          ) : (
            newForm && stepForm(newForm)
          )}
        </Section>
      )}

      <Section title={`History${steps.length ? ` (${steps.length})` : ''}`}>
        {/* Editing a step: here, with the record */}
        {form?.step && stepForm(form)}

        {history.isLoading && <Spinner className="h-5 w-5" />}
        {history.error && <ErrorState message={history.error.message} onRetry={() => history.refetch()} />}
        {!history.isLoading && !history.error && steps.length === 0 && (
          <p className="text-muted-300">Nothing yet. Each wash, dry, iron or treatment shows here.</p>
        )}

        {steps.map((step) => {
          const Icon = STEP_ICONS[step.type];
          const running = isRunning(step);
          const machines = step.machineIds.map((id) => equipmentNames.get(id) ?? 'Deleted equipment').join(' + ');
          const program = [machines, step.machineProgram, step.washProgramId ? programNames.get(step.washProgramId) : ''].filter(Boolean).join(' · ');
          const usedProducts = step.products.map((p) => formatProductAmount(p, productNames)).join(', ');
          const others = step.batches.filter((entry) => entry.batchId !== batch.id);
          const own = step.batches.find((entry) => entry.batchId === batch.id);
          const ownTag = own?.tag;
          return (
            <div key={step.id} className={`flex gap-2 border-l-2 pl-3 ${running ? 'border-warning-400' : 'border-accent-400'}`}>
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${running ? 'text-warning-300' : 'text-accent-300'}`} aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">
                    {stepTypeLabel(step.type)}
                    {step.type === 'dry' && own?.loads ? ` · ${plural(own.loads, 'load')}` : ''}
                  </span>
                  {running && <Badge tone="warning">{step.type === 'hang-dry' ? 'Hanging' : 'Running'}</Badge>}
                  <span className="text-muted-300">{step.operator.name}</span>
                </p>
                {program && <p className="text-xs text-accent-100">{program}</p>}
                {usedProducts && <p className="text-xs text-muted-300">{usedProducts}</p>}
                {(others.length > 0 || ownTag) && (
                  <p className="text-xs text-muted-300">
                    {ownTag ? `Net ${ownTag}` : ''}
                    {ownTag && others.length ? ' · ' : ''}
                    {others.length > 0 && 'with '}
                    {others.map((entry, index) => {
                      const other = batchById.get(entry.batchId);
                      return (
                        <span key={entry.batchId}>
                          {index > 0 && ', '}
                          {other ? (
                            <Link to={`/batches/${other.id}`} className="text-accent-300 hover:text-white">
                              {batchLabel(other)}
                            </Link>
                          ) : (
                            'another batch'
                          )}
                          {entry.tag ? ` (net ${entry.tag})` : ''}
                        </span>
                      );
                    })}
                  </p>
                )}
                <p className="text-xs text-accent-200">
                  {running
                    ? `Since ${formatStepTime(step.startedAt)}${step.expectedEndAt ? ` · ends about ${formatStepTime(step.expectedEndAt)}` : ''}`
                    : `${formatStepTime(step.startedAt)} → ${formatStepTime(step.endedAt as string)} · ${formatMinutes(stepMinutes(step))}`}
                </p>
                {step.note && <p className="whitespace-pre-wrap text-xs">{step.note}</p>}
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <IconButton icon={Pencil} label="Edit step" onClick={() => setForm({ type: step.type, step })} />
                <IconButton icon={Trash2} label="Delete step" onClick={() => remove(step)} disabled={removeStep.isPending} />
              </div>
            </div>
          );
        })}
      </Section>
    </>
  );
}
