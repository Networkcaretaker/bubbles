import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRightLeft, ArrowUp, CircleStop, Play, Repeat, Undo2 } from 'lucide-react';
import type { Batch, BatchQueue } from '../../types/batch_interface';
import type { Equipment } from '../../types/equipment_interface';
import type { ProcessStep } from '../../types/process_step_interface';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { Field, FieldRow, FormActions, Select } from '../../components/ui/Form';
import { batchHooks } from '../../hooks/batchHooks';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { washProgramHooks } from '../../hooks/washingHooks';
import { useCurrentUserRef } from '../../hooks/userHooks';
import { useNow } from '../../hooks/useNow';
import { batchLabel, machineQueue } from '../../functions/batch_functions';
import { pinnedFirst, programLabel } from '../../functions/equipment_functions';
import { expectedEnd, formatStepTime } from '../../functions/process_step_functions';
import { amountsForLoads } from '../../functions/washing_functions';
import { plural } from '../../functions/shared_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';

type Kind = 'wash' | 'dry' | 'iron';
const WORDS = {
  wash: { step: 'wash', doing: 'washing', back: 'Counted', machine: 'washer' },
  dry: { step: 'dry', doing: 'drying', back: 'Washed', machine: 'dryer' },
  iron: { step: 'iron', doing: 'ironing', back: 'Ready to iron', machine: 'iron' },
} as const;

type MoveValues = Pick<BatchQueue, 'machineProgram' | 'washProgramId' | 'products'>;

// One machine's queue in the admin app (James, 2026-12-11), as the Laundry app's Washing (Drying, Ironing) → Machines:
// Auto Run (washers and dryers), the queue in order (first to go at the top) with move up / down, move to another
// machine of the same kind (its cycle and, for a wash, the recipe) and take out of the queue (back to Counted, Washed
// or Ready to iron), Start the top batch (a step from what was queued, the signed-in user as who did it) and Auto Run
// on / off. The same code as the Laundry app saves it all, so both show the same queue.
// `machines` are all the machines of this kind (to move to); `batches` the active batches; `step` what's running.
export function QueuePanel({ machine, kind, machines, batches, step, describe }: {
  machine: Equipment;
  kind: Kind;
  machines: Equipment[];
  batches: Batch[];
  step: ProcessStep | undefined;
  describe: (batch: Batch) => string; // "WO-0165 · Babiana · 2 loads · Cotton 60"
}) {
  const words = WORDS[kind];
  const me = useCurrentUserRef();
  const now = useNow();
  const startStep = processStepHooks.useStart();
  const swap = batchHooks.useSwapQueue();
  const move = batchHooks.useMoveQueue();
  const unqueue = batchHooks.useRemoveFromQueue();
  const setAutoRun = equipmentHooks.useSetAutoRun();
  const [moving, setMoving] = useState<Batch | null>(null);

  const queue = machineQueue(batches, machine.id, kind);
  const next = queue[0];
  const auto = machine.autoRun;
  const stopped = !auto && machine.autoRunStop && now.getTime() - Date.parse(machine.autoRunStop.at) < 12 * 3_600_000 ? machine.autoRunStop : null;
  const outOfService = machine.status === 'out-of-service';
  const operator = me ? { uid: me.userId, name: me.name } : null;
  const busy = startStep.isPending || setAutoRun.isPending;

  const start = async (batch: Batch): Promise<boolean> => {
    const queued = batch.queue;
    if (!queued || !operator) return false;
    const startedAt = new Date().toISOString();
    const minutes = machine.programs.find((program) => program.name === queued.machineProgram)?.minutes ?? null;
    try {
      await startStep.mutateAsync({
        type: words.step,
        equipmentIds: [machine.id],
        machineProgram: queued.machineProgram,
        washProgramId: kind === 'wash' ? queued.washProgramId : null,
        products: kind === 'wash' ? queued.products : [],
        batches: [{ batchId: batch.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '', ...(kind === 'dry' ? { loads: queued.loads } : {}) }],
        operator,
        startedAt,
        expectedEndAt: expectedEnd(startedAt, minutes),
        endedAt: null,
        note: '',
      });
    } catch {
      return false; // The error message is shown automatically
    }
    toast.success(`${batchLabel(batch)} ${words.doing} in ${machine.name}`);
    return true;
  };

  // Auto Run on: start the top batch now if the machine is free, then the server carries on
  const autoRunOn = async () => {
    if (!operator) return;
    if (step && !step.expectedEndAt) {
      toast.error(`The ${words.step} in ${machine.name} has no end time, so Auto Run can’t tell when it’s done. Finish it first.`);
      return;
    }
    if (!step && next) {
      const minutes = machine.programs.find((program) => program.name === next.queue?.machineProgram)?.minutes ?? null;
      if (!(await start(next))) return;
      if (!minutes) {
        toast.error(`${next.queue?.machineProgram || 'Its cycle'} has no time set, so Auto Run stays off: finish it by hand.`);
        return;
      }
    }
    try {
      await setAutoRun.mutateAsync({ id: machine.id, autoRun: { by: operator, since: new Date().toISOString(), lastEndedAt: null } });
    } catch {
      return;
    }
    toast.success(`Auto Run on for ${machine.name}`);
  };

  const autoRunOff = async () => {
    try {
      await setAutoRun.mutateAsync({ id: machine.id, autoRun: null, reason: `Stopped by ${me?.name ?? 'a user'}` });
    } catch {
      return;
    }
    toast.success(`Auto Run stopped on ${machine.name}`);
  };

  const reorder = async (a: Batch, b: Batch) => {
    try {
      await swap.mutateAsync({ a, b });
    } catch {
      // The error message is shown automatically
    }
  };

  const takeOut = async (batch: Batch) => {
    const label = batchLabel(batch);
    const confirmed = await confirmDialog({ title: `Take ${label} out of the queue?`, message: `It goes back to ${words.back}, off ${machine.name}'s list.`, confirmLabel: 'Take out' });
    if (!confirmed) return;
    try {
      await unqueue.mutateAsync(batch);
    } catch {
      return;
    }
    toast.success(`${label} is back in ${words.back}`);
  };

  const moveTo = async (batch: Batch, target: Equipment, values: MoveValues) => {
    try {
      await move.mutateAsync({ batchId: batch.id, move: { equipmentId: target.id, ...values } });
    } catch {
      return;
    }
    toast.success(`${batchLabel(batch)} moved to ${target.name}`);
    setMoving(null);
  };

  return (
    <div className="space-y-2">
      {auto && (
        <p className="rounded-md border border-accent-300 bg-accent-600/30 px-2 py-1 text-xs text-accent-50">
          {[
            `Auto Run on since ${formatStepTime(auto.since)} (${auto.by.name})`,
            step?.expectedEndAt && next
              ? `${batchLabel(next)} starts about ${formatStepTime(new Date(Date.parse(step.expectedEndAt) + 60_000).toISOString())}`
              : step
                ? `stops after this ${words.step}: nothing queued`
                : next
                  ? `${batchLabel(next)} starts within a minute or two`
                  : 'stops: nothing queued',
          ].join(' · ')}
        </p>
      )}
      {stopped && <p className="text-xs text-muted-300">{`Auto Run stopped ${formatStepTime(stopped.at)}: ${stopped.reason}`}</p>}

      <p className="text-xs font-medium text-accent-400">{queue.length ? `Queue (${queue.length}), first to go at the top` : 'Nothing queued'}</p>
      {queue.map((batch, index) => (
        <div key={batch.id} className="space-y-2 rounded-md border border-accent-500/40 bg-brand-900/30 p-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-accent-100">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <Link to={`/batches/${batch.id}`} className="block truncate font-bold text-accent-300 hover:text-white">
                {batchLabel(batch)}
              </Link>
              <p className="truncate text-xs text-muted-300">{describe(batch)}</p>
            </div>
            {index > 0 && <IconButton icon={ArrowUp} label={`Move ${batchLabel(batch)} up`} onClick={() => reorder(batch, queue[index - 1])} disabled={swap.isPending} />}
            {index < queue.length - 1 && <IconButton icon={ArrowDown} label={`Move ${batchLabel(batch)} down`} onClick={() => reorder(batch, queue[index + 1])} disabled={swap.isPending} />}
            <IconButton icon={ArrowRightLeft} label={`Move ${batchLabel(batch)} to another ${words.machine}`} active={moving?.id === batch.id} onClick={() => setMoving(moving?.id === batch.id ? null : batch)} />
            <IconButton icon={Undo2} label={`Take ${batchLabel(batch)} out of the queue`} onClick={() => takeOut(batch)} disabled={unqueue.isPending} />
          </div>
          {moving?.id === batch.id && (
            <MoveForm
              batch={batch}
              kind={kind}
              machines={machines.filter((other) => other.id !== machine.id && other.status !== 'out-of-service')}
              queued={(id) => machineQueue(batches, id, kind).length}
              busy={move.isPending}
              onMove={(target, values) => moveTo(batch, target, values)}
              onCancel={() => setMoving(null)}
            />
          )}
        </div>
      ))}

      {/* Start the top batch, and Auto Run (not for irons) */}
      {auto ? (
        <Button variant="secondary" icon={CircleStop} onClick={autoRunOff} loading={setAutoRun.isPending}>
          Stop Auto Run
        </Button>
      ) : (
        (next || (step && kind !== 'iron')) && (
          <div className="flex flex-wrap gap-2">
            {next && (
              <Button icon={Play} onClick={() => start(next)} disabled={Boolean(step) || busy || !operator || outOfService}>
                {step ? `Finish first, then start ${batchLabel(next)}` : `Start ${batchLabel(next)}`}
              </Button>
            )}
            {kind !== 'iron' && (
              <Button variant="secondary" icon={Repeat} onClick={autoRunOn} disabled={busy || !operator || outOfService || (!next && !step)}>
                Auto Run
              </Button>
            )}
          </div>
        )
      )}
      {outOfService && queue.length > 0 && <Badge tone="danger">Out of service: move its queue to another {words.machine}</Badge>}
    </div>
  );
}

// Moving a queued batch to another machine (as the Laundry app's move popup): the machine (it joins the end of its
// queue), its cycle (kept if the new machine has one of the same name) and, for a wash, the recipe (the one already
// chosen first). Keeping the recipe keeps the queue's products; another recipe gets its per-load amounts × the loads.
function MoveForm({ batch, kind, machines, queued, busy, onMove, onCancel }: {
  batch: Batch;
  kind: Kind;
  machines: Equipment[];
  queued: (id: string) => number;
  busy: boolean;
  onMove: (target: Equipment, values: MoveValues) => void;
  onCancel: () => void;
}) {
  const { data: recipes = [] } = washProgramHooks.useList();
  const current = batch.queue?.washProgramId ?? null;
  const [targetId, setTargetId] = useState('');
  const [machineProgram, setMachineProgram] = useState('');
  const [recipeId, setRecipeId] = useState(current ?? '');
  const [error, setError] = useState<string>();
  const target = machines.find((entry) => entry.id === targetId);

  const recipeOptions = recipes
    .filter((recipe) => recipe.status !== 'inactive' || recipe.id === current)
    .sort((a, b) => Number(b.id === current) - Number(a.id === current) || a.name.localeCompare(b.name))
    .map((recipe) => ({ value: recipe.id, label: recipe.id === current ? `${recipe.name} (chosen before: keeps its products)` : recipe.name }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!target) return setError(`Choose the ${WORDS[kind].machine} to move it to.`);
    setError(undefined);
    if (kind !== 'wash') return onMove(target, { machineProgram, washProgramId: null, products: [] });
    const recipe = recipes.find((entry) => entry.id === recipeId);
    const products =
      (recipeId || null) === current && batch.queue
        ? batch.queue.products // Same recipe: keep the amounts as they were set
        : amountsForLoads(recipe?.products ?? [], batch.queue?.loads ?? 1).filter((entry) => (entry.amount ?? 0) > 0);
    onMove(target, { machineProgram, washProgramId: recipeId || null, products });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-2 border-t border-accent-500/30 pt-2">
      <FieldRow>
        <Field label={`Move to`} hint={machines.length ? 'It joins the end of that queue' : `There’s no other ${WORDS[kind].machine} in service`}>
          <Select
            placeholder={`Choose a ${WORDS[kind].machine}…`}
            options={machines.map((entry) => ({ value: entry.id, label: `${entry.name} · ${queued(entry.id) ? `${queued(entry.id)} queued` : 'nothing queued'}` }))}
            value={targetId}
            onChange={(e) => {
              const chosen = machines.find((entry) => entry.id === e.target.value);
              setTargetId(e.target.value);
              // Keep the cycle if the new machine has one of the same name
              setMachineProgram(chosen?.programs.some((program) => program.name === batch.queue?.machineProgram) ? (batch.queue?.machineProgram ?? '') : '');
            }}
          />
        </Field>
        <Field label={kind === 'iron' ? 'Program' : 'Cycle'}>
          <Select
            placeholder="Not set"
            options={pinnedFirst(target?.programs ?? []).map((program) => ({ value: program.name, label: `${program.pinned ? '📌 ' : ''}${programLabel(program)}` }))}
            value={machineProgram}
            onChange={(e) => setMachineProgram(e.target.value)}
            disabled={!target || !target.programs.length}
          />
        </Field>
      </FieldRow>
      {kind === 'wash' && (
        <Field label="Wash recipe" hint={`Another recipe gets its products for ${plural(batch.queue?.loads ?? 1, 'load')}`}>
          <Select placeholder="No recipe" options={recipeOptions} value={recipeId} onChange={(e) => setRecipeId(e.target.value)} />
        </Field>
      )}
      {error && <p className="text-sm text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={busy} submitLabel="Move" />
    </form>
  );
}
