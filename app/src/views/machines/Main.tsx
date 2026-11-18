import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Gauge } from 'lucide-react';
import type { Equipment } from '../../types/equipment_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { EQUIPMENT_TYPE_OPTIONS, formatCapacity } from '../../functions/equipment_functions';
import { formatStepTime, formatTimeLeft, machineStatus, runningByEquipment, stepTypeLabel } from '../../functions/process_step_functions';
import type { MachineStatus } from '../../functions/process_step_functions';
import { batchLabel } from '../../functions/batch_functions';
import { workOrderName } from '../../functions/work_order_functions';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { useNow } from '../../hooks/useNow';
import { toast } from '../../stores/toastStore';
import { MachineBadge } from './MachineBadge';

// Every machine at a glance: free, running (what's in it, who, when it ends) or out of service. Updates live as
// steps are started and finished anywhere; the countdowns tick every minute.
export default function Main() {
  const equipmentQuery = equipmentHooks.useList();
  const runningQuery = processStepHooks.useRunning();
  const finishStep = processStepHooks.useFinish();
  const { data: batches = [] } = batchHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const now = useNow();

  const equipment = equipmentQuery.data ?? [];
  const running = useMemo(() => runningByEquipment(runningQuery.data ?? []), [runningQuery.data]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  const statuses = equipment.map((machine) => ({ machine, status: machineStatus(machine, running, now) }));
  const hanging = (runningQuery.data ?? []).filter((step) => step.type === 'hang-dry');
  const count = (state: MachineStatus['state']) => statuses.filter((entry) => entry.status.state === state).length;

  const finish = async (stepId: string, label: string) => {
    try {
      await finishStep.mutateAsync(stepId);
    } catch {
      return;
    }
    toast.success(`${label} finished`);
  };

  if (equipmentQuery.isLoading) {
    return (
      <Page title="Machines" icon={Gauge}>
        <LoadingState />
      </Page>
    );
  }
  if (equipmentQuery.error) {
    return (
      <Page title="Machines" icon={Gauge}>
        <ErrorState message={equipmentQuery.error.message} onRetry={() => equipmentQuery.refetch()} />
      </Page>
    );
  }

  return (
    <Page title="Machines" icon={Gauge}>
      {equipment.length === 0 && hanging.length === 0 ? (
        <EmptyState icon={Gauge} title="No machines yet" message="Add washers, dryers and irons under Setup → Equipment." />
      ) : (
        <>
          <Panel>
            <p className="text-sm text-accent-50">
              <span className="font-bold text-white">{count('running')}</span> running · <span className="font-bold text-white">{count('free')}</span> free
              {count('out-of-service') > 0 && (
                <>
                  {' '}
                  · <span className="font-bold text-white">{count('out-of-service')}</span> out of service
                </>
              )}
            </p>
            {runningQuery.error && <p className="pt-1 text-xs text-danger-300">Couldn't load what's running: {runningQuery.error.message}</p>}
          </Panel>

          {EQUIPMENT_TYPE_OPTIONS.map((option) => {
            const ofType = statuses.filter((entry) => entry.machine.type === option.value);
            if (ofType.length === 0) return null;
            return (
              <Section key={option.value} title={`${option.label}s`}>
                {ofType.map(({ machine, status }) => (
                  <MachineRow
                    key={machine.id}
                    machine={machine}
                    status={status}
                    now={now}
                    describeBatch={(batchId) => {
                      const batch = batchById.get(batchId);
                      if (!batch) return undefined;
                      return { id: batch.id, label: `${batchLabel(batch)} · ${workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId))}` };
                    }}
                    onFinish={finish}
                    finishing={finishStep.isPending}
                  />
                ))}
              </Section>
            );
          })}
        </>
      )}

      {/* Hang drying uses no machine; what's hanging and when it should be dry */}
      {hanging.length > 0 && (
        <Section title={`Hang drying (${hanging.length})`}>
          {hanging.map((step) => {
            const status: MachineStatus = {
              state: 'running',
              step,
              minutesLeft: step.expectedEndAt ? (new Date(step.expectedEndAt).getTime() - now.getTime()) / 60_000 : null,
            };
            const overdue = status.minutesLeft !== null && status.minutesLeft !== undefined && status.minutesLeft < 0;
            return (
              <div key={step.id} className="space-y-1 border-l-2 border-warning-400 pl-3">
                <p className="text-xs">
                  {step.batches.map((entry, index) => {
                    const batch = batchById.get(entry.batchId);
                    return (
                      <span key={entry.batchId}>
                        {index > 0 && ', '}
                        {batch ? (
                          <Link to={`/batches/${batch.id}`} className="font-bold text-accent-300 hover:text-white">
                            {batchLabel(batch)} · {workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId))}
                          </Link>
                        ) : (
                          'a batch'
                        )}
                      </span>
                    );
                  })}
                  <span className="text-muted-300"> · {step.operator.name}</span>
                </p>
                <p className={`text-xs ${overdue ? 'text-danger-300' : 'text-accent-200'}`}>
                  Hanging since {formatStepTime(step.startedAt, now)} ·{' '}
                  {step.expectedEndAt ? (overdue ? `should have been dry by ${formatStepTime(step.expectedEndAt, now)}` : `dry by about ${formatStepTime(step.expectedEndAt, now)}`) : 'no end set'}
                </p>
                <Button variant="secondary" onClick={() => finish(step.id, 'Hang drying')} disabled={finishStep.isPending}>
                  <Check className="h-4 w-4" /> Dry: finish
                </Button>
              </div>
            );
          })}
        </Section>
      )}
    </Page>
  );
}

interface MachineRowProps {
  machine: Equipment;
  status: MachineStatus;
  now: Date;
  describeBatch: (batchId: string) => { id: string; label: string } | undefined;
  onFinish: (stepId: string, label: string) => void;
  finishing: boolean;
}

function MachineRow({ machine, status, now, describeBatch, onFinish, finishing }: MachineRowProps) {
  const step = status.step;
  const overrunning = status.minutesLeft !== null && status.minutesLeft !== undefined && status.minutesLeft < 0;
  return (
    <div className={`space-y-1 border-l-2 pl-3 ${step ? 'border-warning-400' : 'border-accent-400'} ${status.state === 'out-of-service' ? 'opacity-60' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <Link to={`/equipment/${machine.id}`} className="min-w-0 truncate font-bold hover:text-accent-300">
          {machine.name}
          {formatCapacity(machine) && <span className="font-normal text-muted-300"> · {formatCapacity(machine)}</span>}
        </Link>
        <MachineBadge status={status} />
      </div>
      {step && (
        <>
          <p className={`text-xs ${overrunning ? 'text-danger-300' : 'text-accent-200'}`}>
            {stepTypeLabel(step.type)}
            {step.machineProgram ? ` · ${step.machineProgram}` : ''} · {formatTimeLeft(status, now)}
          </p>
          <p className="text-xs">
            {step.batches.map((entry, index) => {
              const batch = describeBatch(entry.batchId);
              return (
                <span key={entry.batchId}>
                  {index > 0 && ', '}
                  {batch ? (
                    <Link to={`/batches/${batch.id}`} className="text-accent-300 hover:text-white">
                      {batch.label}
                    </Link>
                  ) : (
                    'a batch'
                  )}
                  {entry.tag ? ` (net ${entry.tag})` : ''}
                </span>
              );
            })}
            <span className="text-muted-300"> · {step.operator.name}</span>
          </p>
          <Button variant="secondary" onClick={() => onFinish(step.id, `${machine.name}: ${stepTypeLabel(step.type).toLowerCase()}`)} disabled={finishing}>
            <Check className="h-4 w-4" /> Finish
          </Button>
        </>
      )}
    </div>
  );
}
