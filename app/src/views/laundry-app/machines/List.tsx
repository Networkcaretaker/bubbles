import { useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Gauge, Shirt, WashingMachine, Wind } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { machineHooks } from '../../../hooks/machineHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { machineQueue } from '../../../functions/batch_functions';
import { queueKindOf } from '../../../functions/equipment_functions';
import { runningByMachine } from '../../../functions/process_step_functions';
import type { EquipmentType } from '../../../types/equipment_interface';
import { GroupTitle } from '../records/Parts';
import { MachineStateBadge } from './Parts';

const GROUPS: { type: EquipmentType; title: string; icon: LucideIcon }[] = [
  { type: 'washer', title: 'Washers', icon: WashingMachine },
  { type: 'dryer', title: 'Dryers', icon: Wind },
  { type: 'roller-iron', title: 'Roller irons', icon: Shirt },
  { type: 'hand-iron', title: 'Hand irons', icon: Shirt },
  { type: 'other', title: 'Other machines', icon: Gauge },
];

// /laundry-app/{staffId}/machines (James, 2026-12-14; was a choice of washers or dryers): every machine, grouped by
// type, with how many batches are queued and whether it's Free, Running or Out of service. A machine opens its page.
export default function AppMachines() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const { data: machines, isLoading, error, refetch } = machineHooks.useInfoList();
  const active = batchHooks.useActive();
  const { data: running = [] } = processStepHooks.useRunning();
  const runningOn = useMemo(() => runningByMachine(running), [running]);
  const batches = active.data ?? [];

  // Auto Run starts and finishes steps on the server: the queues change when they do
  const runningIds = running.map((step) => step.id).join();
  const { refetch: refetchBatches } = active;
  useEffect(() => {
    refetchBatches();
  }, [runningIds, refetchBatches]);

  const loadError = error ?? active.error;

  return (
    <AppPage title="Machines" icon={Gauge} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose a machine to see its queue</p>}>
      {isLoading || active.isLoading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorState message={loadError.message} onRetry={() => { refetch(); refetchBatches(); }} />
      ) : !machines?.length ? (
        <EmptyState icon={Gauge} title="No machines yet" message="Machines are added in the admin app." />
      ) : (
        GROUPS.map(({ type, title, icon }) => {
          const group = machines.filter((machine) => machine.type === type).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          if (!group.length) return null;
          const kind = queueKindOf(type);
          return (
            <div key={type} className="space-y-3">
              <GroupTitle title={title} count={group.length} />
              <TouchGrid>
                {group.map((machine) => {
                  const queued = kind ? machineQueue(batches, machine.id, kind).length : 0;
                  return (
                    <TouchCard
                      key={machine.id}
                      to={`${base}/machines/${machine.id}`}
                      title={machine.name}
                      subtitle={kind ? (queued ? `${queued} queued` : 'Nothing queued') : undefined}
                      icon={icon}
                      badge={<MachineStateBadge outOfService={machine.status === 'out-of-service'} running={runningOn.has(machine.id)} />}
                    />
                  );
                })}
              </TouchGrid>
            </div>
          );
        })
      )}
    </AppPage>
  );
}
