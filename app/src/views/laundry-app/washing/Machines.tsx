import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowDown, ArrowRightLeft, ArrowUp, Ban, Check, ChevronDown, ChevronUp, CircleStop, FlaskConical, Pin, Play, Repeat, Timer, Shirt, Undo2, WashingMachine, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { machineHooks } from '../../../hooks/machineHooks';
import { productHooks, washProgramHooks } from '../../../hooks/washingHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { batchLabel, itemCount, machineQueue } from '../../../functions/batch_functions';
import { expectedEnd, formatStepTime, runningByMachine } from '../../../functions/process_step_functions';
import { formatProgramSettings, pinnedPrograms, programLabel } from '../../../functions/equipment_functions';
import { amountsForLoads } from '../../../functions/washing_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import { confirmDialog } from '../../../stores/confirmStore';
import { toast } from '../../../stores/toastStore';
import type { Batch, BatchQueue } from '../../../types/batch_interface';
import type { MachineInfo } from '../../../types/machine_interface';
import type { ProcessStep } from '../../../types/process_step_interface';
import { SquareButton } from '../inspection/Parts';
import { MachineStateBadge } from '../machines/Parts';

// Laundry app → Washing → Machines (James, 2026-12-08): each washer with what's running and its queue. The queue's
// order can be changed (up / down) and a batch moved to another washer. Start starts the batch at the top of the
// queue as a wash step (machine, cycle, recipe and products from its queue; the staff member as who did it): it moves
// to Washing. Finish finishes the machine's running step. Auto Run (James, 2026-12-08) starts the top batch now (or
// waits for the running wash), then the server (functions/src/autoRun.ts) finishes each wash at its expected end and
// starts the next a minute later, until the queue is empty. Stop Auto Run, or Finish (which also stops it), any time.
// kind="dry" (Drying → Machines, James 2026-12-08): the same for dryers and their dry queues (dry steps, no recipe or
// products; a finished dry moves its batches to Dried; taking one out of the queue sends it back to Washed).
// kind="iron" (Ironing → Machines, James 2026-12-08): roller and hand irons and their iron queues (iron steps; Ironed
// when finished; back to Dried when taken out). No Auto Run for irons.
const KINDS = {
  wash: { section: 'washing', types: ['washer'], title: 'Washers', machines: 'washers', machine: 'washer', step: 'wash', icon: WashingMachine, doing: 'washing', back: 'Counted' },
  dry: { section: 'drying', types: ['dryer'], title: 'Dryers', machines: 'dryers', machine: 'dryer', step: 'dry', icon: Wind, doing: 'drying', back: 'Washed' },
  iron: { section: 'ironing', types: ['roller-iron', 'hand-iron'], title: 'Irons', machines: 'irons', machine: 'iron', step: 'iron', icon: Shirt, doing: 'ironing', back: 'Dried' },
} as const;
type Kind = keyof typeof KINDS;

export default function WashingMachines({ kind = 'wash' }: { kind?: Kind }) {
  const words = KINDS[kind];
  const { staffId } = useParams<{ staffId: string }>();
  return (
    <AppPage title="Machines" icon={words.icon} back={`/laundry-app/${staffId}/${words.section}`} subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${words.title} and their queues`}</p>}>
      <MachineQueues kind={kind} />
    </AppPage>
  );
}

// The machines of a kind with what's running and their queues, or only machineId's (its own page, machines/Page.tsx,
// James 2026-12-14): the same buttons in both places
export function MachineQueues({ kind, machineId }: { kind: Kind; machineId?: string }) {
  const words = KINDS[kind];
  const MachineIcon: LucideIcon = words.icon;
  const { staffId } = useParams<{ staffId: string }>();
  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: equipment = [], isLoading, error, refetch } = machineHooks.useInfoList();
  const active = batchHooks.useActive();
  const { data: running = [] } = processStepHooks.useRunning();
  const { data: orders = [] } = workOrderHooks.useActive();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const startStep = processStepHooks.useStart();
  const finishStep = processStepHooks.useFinish();
  const swap = batchHooks.useSwapQueue();
  const move = batchHooks.useMoveQueue();
  const unqueue = batchHooks.useRemoveFromQueue();
  const setAutoRun = machineHooks.useSetAutoRun();
  const [moving, setMoving] = useState<{ batch: Batch; from: MachineInfo } | null>(null);

  const batches = useMemo(() => active.data ?? [], [active.data]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const runningOn = useMemo(() => runningByMachine(running), [running]);

  // Auto Run changes things on the server: follow when a wash starts or finishes, and check the machines every 30 s
  // while any is on Auto Run (it stops itself when the queue is empty)
  const anyAuto = equipment.some((machine) => machine.autoRun);
  const runningIds = running.map((step) => step.id).join();
  const { refetch: refetchBatches } = active;
  useEffect(() => {
    refetch();
    refetchBatches();
  }, [runningIds, refetch, refetchBatches]);
  useEffect(() => {
    if (!anyAuto) return;
    const timer = window.setInterval(() => refetch(), 30_000);
    return () => window.clearInterval(timer);
  }, [anyAuto, refetch]);

  // Washers in service, and any out of service that still have a queue or a step running
  const washers = equipment
    .filter((machine) => (words.types as readonly string[]).includes(machine.type) && (machine.status !== 'out-of-service' || runningOn.has(machine.id) || machineQueue(batches, machine.id, kind).length > 0))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = machineId ? equipment.filter((machine) => machine.id === machineId) : washers;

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

  const start = async (machine: MachineInfo, batch: Batch): Promise<boolean> => {
    const queue = batch.queue;
    if (!queue || !member) return false;
    const startedAt = new Date().toISOString();
    const minutes = machine.programs.find((program) => program.name === queue.machineProgram)?.minutes ?? null;
    try {
      await startStep.mutateAsync({
        type: words.step,
        machineIds: [machine.id],
        machineProgram: queue.machineProgram,
        washProgramId: kind === 'wash' ? queue.washProgramId : null,
        products: kind === 'wash' ? queue.products : [],
        batches: [{ batchId: batch.id, workOrderId: batch.workOrderId, tag: batch.tag ?? '', ...(kind === 'dry' ? { loads: queue.loads } : {}) }],
        operator: { uid: member.userId, name: member.name },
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
  const autoRunOn = async (machine: MachineInfo, step: ProcessStep | undefined, next: Batch | undefined) => {
    if (!member) return;
    if (step && !step.expectedEndAt) {
      toast.error(`The ${words.step} in ${machine.name} has no end time, so Auto Run can’t tell when it’s done. Finish it first.`);
      return;
    }
    if (!step && next) {
      const minutes = machine.programs.find((program) => program.name === next.queue?.machineProgram)?.minutes ?? null;
      const started = await start(machine, next);
      if (!started) return;
      if (!minutes) {
        toast.error(`${next.queue?.machineProgram || 'Its cycle'} has no time set, so Auto Run stays off: finish it by hand.`);
        return;
      }
    }
    try {
      await setAutoRun.mutateAsync({ id: machine.id, autoRun: { by: { uid: member.userId, name: member.name }, since: new Date().toISOString(), lastEndedAt: null } });
    } catch {
      return;
    }
    toast.success(`Auto Run on for ${machine.name}`);
  };

  const autoRunOff = async (machine: MachineInfo, reason = `Stopped by ${member?.name ?? 'staff'}`) => {
    try {
      await setAutoRun.mutateAsync({ id: machine.id, autoRun: null, reason });
    } catch {
      return false;
    }
    return true;
  };

  const finish = async (machine: MachineInfo, step: ProcessStep) => {
    const names = step.batches.map((entry) => (batchById.get(entry.batchId) ? batchLabel(batchById.get(entry.batchId) as Batch) : 'a batch')).join(', ');
    const confirmed = await confirmDialog({
      title: `${machine.name}: finished?`,
      message: `The ${words.step} of ${names} is done.${machine.autoRun ? ' This also stops Auto Run.' : ''}`,
      confirmLabel: machine.autoRun ? 'Finish and stop' : 'Finish',
    });
    if (!confirmed) return;
    if (machine.autoRun && !(await autoRunOff(machine, `Finished by hand by ${member?.name ?? 'staff'}`))) return;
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

  const moveTo = async (target: MachineInfo, values: MoveValues) => {
    if (!moving) return;
    try {
      await move.mutateAsync({ batchId: moving.batch.id, move: { machineId: target.id, ...values } });
    } catch {
      return;
    }
    toast.success(`${batchLabel(moving.batch)} moved to ${target.name}`);
    setMoving(null);
  };

  // Out of the queue altogether: back to Counted (a wash queue) or Washed (a dry queue)
  const takeOut = async () => {
    if (!moving) return;
    const label = batchLabel(moving.batch);
    const confirmed = await confirmDialog({ title: `Take ${label} out of the queue?`, message: `It goes back to ${words.back}, off ${moving.from.name}'s list.`, confirmLabel: 'Take out' });
    if (!confirmed) return;
    try {
      await unqueue.mutateAsync(moving.batch);
    } catch {
      return;
    }
    toast.success(`${label} is back in ${words.back}`);
    setMoving(null);
  };

  const loading = isLoading || active.isLoading;
  const loadError = error ?? active.error;

  return (
    <>
      {loading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorState message={loadError.message} onRetry={() => { refetch(); active.refetch(); }} />
      ) : !shown.length ? (
        <EmptyState icon={MachineIcon} title={`No ${words.machines}`} message="Add them in the admin app (Setup → Machines)." />
      ) : (
        shown.map((machine) => {
          const step = runningOn.get(machine.id);
          const queue = machineQueue(batches, machine.id, kind);
          const next = queue[0];
          const auto = machine.autoRun;
          const stopped = !auto && machine.autoRunStop && Date.now() - Date.parse(machine.autoRunStop.at) < 12 * 3_600_000 ? machine.autoRunStop : null;
          const outOfService = machine.status === 'out-of-service';
          return (
            <div key={machine.id} className="space-y-3 rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
                  <MachineIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-medium text-white">{machine.name}</p>
                  <p className="truncate text-sm text-accent-300">{queue.length ? `${queue.length} queued` : 'Nothing queued'}</p>
                </div>
                {auto && <Badge tone="accent">Auto Run</Badge>}
                <MachineStateBadge outOfService={outOfService} running={Boolean(step)} />
              </div>

              {auto && (
                <p className="rounded-2xl border border-accent-300 bg-accent-600/30 px-3 py-2 text-sm text-accent-50">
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
              {stopped && (
                <p className="truncate text-sm text-accent-300">{`Auto Run stopped ${formatStepTime(stopped.at)}: ${stopped.reason}`}</p>
              )}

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
                  <TouchButton icon={CircleStop} onClick={() => finish(machine, step)} disabled={finishStep.isPending || setAutoRun.isPending}>
                    {auto ? 'Finish & stop' : 'Finish'}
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

              {auto ? (
                <TouchButton icon={CircleStop} variant="secondary" wide disabled={setAutoRun.isPending} onClick={() => autoRunOff(machine).then((done) => done && toast.success(`Auto Run stopped on ${machine.name}`))}>
                  Stop Auto Run
                </TouchButton>
              ) : (
                (kind === 'iron' ? next : next || step) && (
                  <div className="flex gap-3">
                    {next && (
                      <TouchButton icon={Play} wide disabled={Boolean(step) || startStep.isPending || !member || outOfService} onClick={() => start(machine, next)}>
                        {step ? `Finish first, then start ${batchLabel(next)}` : `Start ${batchLabel(next)}`}
                      </TouchButton>
                    )}
                    {kind !== 'iron' && (
                      <TouchButton
                        icon={Repeat}
                        variant="secondary"
                        wide
                        disabled={startStep.isPending || setAutoRun.isPending || !member || outOfService || (!next && !step)}
                        onClick={() => autoRunOn(machine, step, next)}
                      >
                        Auto Run
                      </TouchButton>
                    )}
                  </div>
                )
              )}
            </div>
          );
        })
      )}

      {moving && (
        <MoveDialog
          label={batchLabel(moving.batch)}
          queue={moving.batch.queue ?? null}
          machines={washers.filter((machine) => machine.id !== moving.from.id && machine.status !== 'out-of-service')}
          queued={(id) => machineQueue(batches, id, kind).length}
          kind={kind}
          busy={move.isPending || unqueue.isPending}
          onMove={moveTo}
          onTakeOut={takeOut}
          onClose={() => setMoving(null)}
        />
      )}
    </>
  );
}

type MoveValues = Pick<BatchQueue, 'machineProgram' | 'washProgramId' | 'products'>;
type MoveStep = 'machine' | 'cycle' | 'recipe';

const tick = <Check className="h-6 w-6 shrink-0 text-accent-300" />;

// The move popup (James, 2026-12-08), as steps: 1 the washer to move to (it joins the end of its queue), or Take out
// of queue (back to Counted) → 2 the cycle (that machine's own programs) → 3 the wash recipe (the one already chosen
// first). Keeping the recipe keeps the queue's products; another recipe gets its per-load amounts × the queue's loads.
// Dryers (kind="dry"): machine and cycle only.
function MoveDialog({ label, queue, machines, queued, kind, busy, onMove, onTakeOut, onClose }: {
  label: string;
  kind: Kind;
  queue: BatchQueue | null;
  machines: MachineInfo[];
  queued: (id: string) => number;
  busy: boolean;
  onMove: (machine: MachineInfo, values: MoveValues) => void;
  onTakeOut: () => void;
  onClose: () => void;
}) {
  const { data: recipes = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const [step, setStep] = useState<MoveStep>('machine');
  const [target, setTarget] = useState<MachineInfo | null>(null);
  const [machineProgram, setMachineProgram] = useState('');
  const [allPrograms, setAllPrograms] = useState(false); // Pinned programs only, until "Show other programs"

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? 'Deleted product';
  const current = queue?.washProgramId ?? null;
  const shownRecipes = recipes
    .filter((recipe) => recipe.status !== 'inactive' || recipe.id === current)
    .sort((a, b) => Number(b.id === current) - Number(a.id === current) || a.name.localeCompare(b.name));

  const finish = (washProgramId: string | null) => {
    if (!target) return;
    if (kind !== 'wash') return onMove(target, { machineProgram, washProgramId: null, products: [] });
    const recipe = recipes.find((entry) => entry.id === washProgramId);
    const productsFor =
      washProgramId === current && queue
        ? queue.products // Same recipe: keep the amounts as they were set
        : amountsForLoads(recipe?.products ?? [], queue?.loads ?? 1).filter((entry) => (entry.amount ?? 0) > 0);
    onMove(target, { machineProgram, washProgramId, products: productsFor });
  };

  const title = step === 'machine' ? `Move ${label} to…` : step === 'cycle' ? `Which cycle on ${target?.name ?? 'the machine'}?` : 'Which wash recipe?';
  const programs = target?.programs ?? [];
  const { shown, others } = pinnedPrograms(programs, machineProgram);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900 to-brand-700 p-4">
        <div>
          <p className="text-xl font-medium text-white">{title}</p>
          <p className="text-sm text-accent-300">{`${step === 'machine' ? 1 : step === 'cycle' ? 2 : 3} of ${kind !== 'wash' ? 2 : 3} · ${step === 'machine' ? 'Machine' : step === 'cycle' ? 'Cycle' : 'Recipe'}`}</p>
        </div>

        {step === 'machine' && (
          <>
            {machines.length ? (
              <div className="grid grid-cols-1 gap-3">
                {machines.map((machine) => (
                  <TouchCard
                    key={machine.id}
                    title={machine.name}
                    subtitle={queued(machine.id) ? `${queued(machine.id)} queued: it goes to the end` : 'Nothing queued: it’s next'}
                    icon={KINDS[kind].icon}
                    disabled={busy}
                    onClick={() => {
                      setTarget(machine);
                      setAllPrograms(false);
                      // Keep the cycle if the new machine has one of the same name
                      setMachineProgram(machine.programs.some((program) => program.name === queue?.machineProgram) ? (queue?.machineProgram ?? '') : '');
                      setStep('cycle');
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="text-accent-300">{`There’s no other ${KINDS[kind].machine} in service.`}</p>
            )}
            <TouchCard title="Take out of queue" subtitle={`Back to ${KINDS[kind].back}`} icon={Undo2} disabled={busy} onClick={onTakeOut} />
          </>
        )}

        {step === 'cycle' &&
          (programs.length ? (
            <div className="grid grid-cols-1 gap-3">
              {(allPrograms ? [...shown, ...others] : shown).map((program) => (
                <TouchCard
                  key={program.name}
                  title={programLabel(program)}
                  subtitle={target ? formatProgramSettings(program, target.type) || undefined : undefined}
                  icon={program.pinned ? Pin : Timer}
                  badge={machineProgram === program.name ? tick : undefined}
                  onClick={() => {
                    setMachineProgram(program.name);
                    if (kind !== 'wash') {
                      if (target) onMove(target, { machineProgram: program.name, washProgramId: null, products: [] });
                    } else setStep('recipe');
                  }}
                />
              ))}
              {others.length > 0 && (
                <TouchButton icon={allPrograms ? ChevronUp : ChevronDown} variant="secondary" wide onClick={() => setAllPrograms(!allPrograms)}>
                  {allPrograms ? 'Pinned programs only' : `Show other programs (${others.length})`}
                </TouchButton>
              )}
            </div>
          ) : (
            <>
              <p className="text-accent-300">{target?.name ?? 'This machine'} has no programs yet (admin: Setup → Machines). You can go on without.</p>
              <TouchButton wide disabled={busy} onClick={() => (kind !== 'wash' ? finish(null) : setStep('recipe'))}>
                Next
              </TouchButton>
            </>
          ))}

        {step === 'recipe' && (
          <div className="grid grid-cols-1 gap-3">
            {shownRecipes.map((recipe) => (
              <TouchCard
                key={recipe.id}
                title={recipe.name}
                subtitle={[recipe.id === current && 'Chosen before: keeps its products', recipe.products.map((product) => productName(product.productId)).join(', ')].filter(Boolean).join(' · ') || undefined}
                icon={FlaskConical}
                badge={recipe.id === current ? tick : undefined}
                disabled={busy}
                onClick={() => finish(recipe.id)}
              />
            ))}
            <TouchCard title="No recipe" subtitle="Choose the products when the wash starts" icon={Ban} badge={current === null ? tick : undefined} disabled={busy} onClick={() => finish(null)} />
          </div>
        )}

        <div className="flex gap-3">
          {step !== 'machine' && (
            <TouchButton variant="secondary" wide disabled={busy} onClick={() => setStep(step === 'recipe' ? 'cycle' : 'machine')}>
              Back
            </TouchButton>
          )}
          <TouchButton variant="secondary" wide onClick={onClose}>
            Cancel
          </TouchButton>
        </div>
      </div>
    </div>
  );
}
