import { useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { CircleAlert, Gauge, Wrench } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Section } from '../../../components/ui/Card';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { machineHooks, servicingHooks } from '../../../hooks/machineHooks';
import { processStepHooks } from '../../../hooks/processStepHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { equipmentTypeLabel, formatCapacity, makeAndModel, queueKindOf, typeHasCapacity } from '../../../functions/equipment_functions';
import { machineServiceKindLabel } from '../../../functions/machine_functions';
import { latestNoteText } from '../../../functions/note_functions';
import { runningByMachine } from '../../../functions/process_step_functions';
import { todayString } from '../../../functions/quote_functions';
import { formatDay } from '../../../functions/shared_functions';
import { toast } from '../../../stores/toastStore';
import type { MachineInfo } from '../../../types/machine_interface';
import { MachineQueues } from '../washing/Machines';
import { MachineStateBadge } from './Parts';
import { ProblemSteps } from './ProblemSteps';
import { ServiceSteps } from './ServiceSteps';

// /laundry-app/{staffId}/machines/{machineId} (James, 2026-12-14): what's running and its queue (the same as on
// the Washing, Drying and Ironing machine pages: start, finish, Auto Run, reorder, move), its details, then Record
// servicing (ServiceSteps) and Report a problem with the machine (ProblemSteps, saved to its notes).
export default function AppMachine() {
  const { staffId, machineId } = useParams<{ staffId: string; machineId: string }>();
  const back = `/laundry-app/${staffId}/machines`;
  const { data: machine, isLoading, error, refetch } = machineHooks.useInfo(machineId);
  const { data: running = [] } = processStepHooks.useRunning();
  const { data: member } = staffHooks.useOneNamed(staffId);
  const [step, setStep] = useState<'page' | 'service' | 'problem'>('page');

  if (isLoading || error || !machine) {
    return (
      <AppPage title="Machine" icon={Gauge} back={back}>
        {isLoading ? <LoadingState /> : <ErrorState message={error?.message ?? 'Machine not found.'} onRetry={() => refetch()} />}
      </AppPage>
    );
  }

  const close = () => setStep('page');
  const staffName = member?.name ?? 'staff';
  if (step === 'service') {
    return <ServiceSteps machine={machine} recordedBy={staffName} onCancel={close} onDone={() => { close(); toast.success(`Servicing recorded for ${machine.name}`); }} />;
  }
  if (step === 'problem') {
    return <ProblemSteps machine={machine} reportedBy={staffName} onCancel={close} onDone={() => { close(); toast.success(`Problem noted on ${machine.name}`); }} />;
  }

  const kind = queueKindOf(machine.type);
  return (
    <AppPage title={machine.name} icon={Gauge} back={back} subtitle={<p className="truncate text-xs font-medium text-accent-300">{equipmentTypeLabel(machine.type)}</p>}>
      {kind && <MachineQueues key={machine.id} kind={kind} machineId={machine.id} />}
      <MachineDetails machine={machine} running={runningByMachine(running).has(machine.id)} />
      <TouchGrid>
        <TouchCard title="Record servicing" subtitle="A service, repair or inspection" icon={Wrench} onClick={() => setStep('service')} />
        <TouchCard title="Report a problem" subtitle="Error code, leaking, not heating…" icon={CircleAlert} onClick={() => setStep('problem')} />
      </TouchGrid>
    </AppPage>
  );
}

// Status, make and model, capacity, the last service and the next one due, and the latest note (e.g. a problem
// already reported)
function MachineDetails({ machine, running }: { machine: MachineInfo; running: boolean }) {
  const { data: records = [] } = servicingHooks.useForMachine(machine.id);
  const last = records[0];
  const nextDue = records.find((record) => record.nextDue)?.nextDue;
  const overdue = Boolean(nextDue && nextDue < todayString());
  const model = makeAndModel(machine);
  const capacity = typeHasCapacity(machine.type) ? formatCapacity(machine) : '';
  const note = latestNoteText(machine.notes);

  const rows: [string, ReactNode][] = [['Status', <MachineStateBadge outOfService={machine.status === 'out-of-service'} running={running} />]];
  if (model) rows.push(['Model', model]);
  if (capacity) rows.push(['Capacity', capacity]);
  rows.push(['Last serviced', last ? `${formatDay(last.date)} · ${machineServiceKindLabel(last.kind)}` : 'Nothing recorded yet']);
  if (nextDue) rows.push(['Next due', <span className={overdue ? 'text-warning-300' : ''}>{`${formatDay(nextDue)}${overdue ? ' (overdue)' : ''}`}</span>]);
  if (note) rows.push(['Latest note', note]);

  return (
    <Section title="Details">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-300">{label}</dt>
            <dd className="min-w-0 break-words text-white">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
