import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Droplets, Flame, ListX, Pencil, Play, Shirt, Sparkles, Trash2, Wind } from 'lucide-react';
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
import { batchLabel } from '../../functions/batch_functions';
import { formatProductAmount } from '../../functions/washing_functions';
import { processStepHooks } from '../../hooks/processStepHooks';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { StepForm } from './StepForm';
import { HangDryForm } from './HangDryForm';
import type { HangDryValues } from './HangDryForm';
import { itemHooks } from '../../hooks/catalogHooks';
import { plural } from '../../functions/shared_functions';
import { hangDryEnd, loadsDried } from '../../functions/process_step_functions';

const STEP_ICONS: Record<ProcessStepType, LucideIcon> = {
  wash: Droplets,
  dry: Flame,
  'hang-dry': Wind,
  iron: Shirt,
  treatment: Sparkles,
};

// A batch's history: every wash, dry, hang dry, iron and treatment step, running ones first, with buttons to start
// the next one. Starting a step moves the batch's status (wash → Washing…).
export default function HistorySection({ batch }: { batch: Batch }) {
  const history = processStepHooks.useForBatch(batch.id);
  const startStep = processStepHooks.useStart();
  const updateStep = processStepHooks.useUpdate();
  const finishStep = processStepHooks.useFinish();
  const removeStep = processStepHooks.useRemove();
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: washPrograms = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: batches = [] } = batchHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const splitOff = batchHooks.useSplitOff();
  const removeFromQueue = batchHooks.useRemoveFromQueue();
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
  const machineQueue = batch.queue && batch.queue.kind !== 'pack' && (batch.status === 'wash-queue' || batch.status === 'dry-queue' || batch.status === 'iron-queue') ? batch.queue : null;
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
  const canStart = batch.status !== 'rejoined' && (batch.itemLines ?? []).length > 0;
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
        equipmentIds: [],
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

  return (
    <Section title={`History${steps.length ? ` (${steps.length})` : ''}`}>
      {/* In a queue: the machine, program, recipe, loads and products saved for it */}
      {queue && !form && (
        <div className="space-y-1 border-l-2 border-accent-300 pl-3">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-bold">
              {queue.kind === 'iron' ? 'Iron' : queue.kind === 'dry' ? 'Dry' : 'Wash'} queue: {equipmentNames.get(queue.equipmentId) ?? 'Deleted machine'}
            </span>
            <Badge tone="accent">Queued</Badge>
          </div>
          <p className="text-xs text-accent-100">
            {[queue.machineProgram, queue.washProgramId ? (programNames.get(queue.washProgramId) ?? 'Deleted recipe') : '', queue.kind === 'iron' ? '' : plural(queue.loads, 'load')].filter(Boolean).join(' · ')}
          </p>
          {queue.products.length > 0 && <p className="text-xs text-muted-300">{queue.products.map((entry) => formatProductAmount(entry, productNames)).join(', ')}</p>}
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

      {/* Start the next step */}
      {canStart && !form && (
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

      {form && !form.step && form.type === 'hang-dry' && !batch.parentBatchId ? (
        <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
          <p className="pb-2 font-bold text-white">Hang dry items: {batchLabel(batch)}</p>
          <HangDryForm batch={batch} items={itemById} onSubmit={hangDry} onCancel={() => setForm(null)} submitting={splitOff.isPending || startStep.isPending} />
        </div>
      ) : (
        form && (
          <div className="rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
            <p className="pb-2 font-bold text-white">{form.step ? `Edit ${stepTypeLabel(form.type).toLowerCase()} step` : `${stepTypeLabel(form.type)}: ${batchLabel(batch)}`}</p>
            <StepForm
              key={form.step?.id ?? form.type}
              type={form.type}
              initial={form.step}
              batch={batch}
              queued={form.step ? null : queuedFor(form.type)}
              onSubmit={submit}
              onCancel={() => setForm(null)}
              submitting={startStep.isPending || updateStep.isPending}
            />
          </div>
        )
      )}

      {history.isLoading && <Spinner className="h-5 w-5" />}
      {history.error && <ErrorState message={history.error.message} onRetry={() => history.refetch()} />}
      {!history.isLoading && !history.error && steps.length === 0 && !form && (
        <p className="text-muted-300">Nothing yet. Each wash, dry, iron or treatment shows here.</p>
      )}

      {steps.map((step) => {
        const Icon = STEP_ICONS[step.type];
        const running = isRunning(step);
        const machines = step.equipmentIds.map((id) => equipmentNames.get(id) ?? 'Deleted equipment').join(' + ');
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
              {running && (
                <Button onClick={() => finish(step)} loading={finishStep.isPending && finishStep.variables === step.id} className="mt-1">
                  <Check className="h-4 w-4" /> Finish
                </Button>
              )}
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <IconButton icon={Pencil} label="Edit step" onClick={() => setForm({ type: step.type, step })} />
              <IconButton icon={Trash2} label="Delete step" onClick={() => remove(step)} disabled={removeStep.isPending} />
            </div>
          </div>
        );
      })}
    </Section>
  );
}
