import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Gauge, Pin, Settings2 } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { NotesSection } from '../../components/notes/NotesSection';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { useNow } from '../../hooks/useNow';
import { equipmentStatusLabel, equipmentTypeLabel, formatCapacity, formatProgramSettings, makeAndModel, pinnedFirst, programLabel, typeHasCapacity } from '../../functions/equipment_functions';
import { formatTimeLeft, machineStatus, runningByEquipment, stepTypeLabel } from '../../functions/process_step_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import { MachineBadge } from './MachineBadge';
import { QueueSection } from './QueueSection';

// Machines → a machine (James, 2026-12-11): what it's doing (Finish), its queue, and its details and programs to read.
// The details and programs are set up (and changed) in Setup → Equipment; the machine's notes live here. For now each
// machine is one equipment record (same id); later several machines may share one equipment setup.
export default function MachinePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const machineQuery = equipmentHooks.useOne(id);
  const machine = machineQuery.data;
  const { data: runningSteps } = processStepHooks.useRunning();
  const finishStep = processStepHooks.useFinish();
  const setAutoRun = equipmentHooks.useSetAutoRun();
  const now = useNow();

  const backButton = <IconButton icon={ArrowLeft} label="Back to machines" onClick={() => navigate('/machines')} />;

  if (machineQuery.isLoading) {
    return (
      <BasePage title="Machine" icon={Gauge} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (machineQuery.error || !machine) {
    return (
      <BasePage title="Machine" icon={Gauge} actions={backButton}>
        <ErrorState message={machineQuery.error?.message ?? 'Machine not found.'} onRetry={() => machineQuery.refetch()} />
      </BasePage>
    );
  }

  const status = machineStatus(machine, runningByEquipment(runningSteps ?? []), now);
  const step = status.step;
  const model = makeAndModel(machine);
  const capacity = formatCapacity(machine);

  // Finishing a machine on Auto Run also stops Auto Run, as in the Laundry app
  const finish = async () => {
    if (!step) return;
    if (machine.autoRun) {
      const confirmed = await confirmDialog({ title: `${machine.name}: finished?`, message: 'This also stops Auto Run.', confirmLabel: 'Finish and stop' });
      if (!confirmed) return;
      try {
        await setAutoRun.mutateAsync({ id: machine.id, autoRun: null, reason: 'Finished by hand' });
      } catch {
        return;
      }
    }
    try {
      await finishStep.mutateAsync(step.id);
    } catch {
      return;
    }
    toast.success(`${machine.name}: ${stepTypeLabel(step.type).toLowerCase()} finished`);
  };

  return (
    <BasePage
      title={machine.name}
      icon={Gauge}
      actions={
        <>
          <IconButton icon={Settings2} label="Set up in Equipment" onClick={() => navigate(`/equipment/${machine.id}`)} />
          {backButton}
        </>
      }
    >
      {/* Summary: what it's doing now */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={machine.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{machine.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{[equipmentTypeLabel(machine.type), model].filter(Boolean).join(' · ')}</p>
          </div>
          <MachineBadge status={status} />
        </div>
        {step && (
          <div className="space-y-2 pt-2">
            <p className="text-xs text-accent-100">
              {stepTypeLabel(step.type)}
              {step.machineProgram ? ` · ${step.machineProgram}` : ''} · {formatTimeLeft(status, now)} · {step.operator.name}
            </p>
            <Button icon={Check} onClick={finish} loading={finishStep.isPending || setAutoRun.isPending}>
              Finish {stepTypeLabel(step.type).toLowerCase()}
            </Button>
          </div>
        )}
      </Panel>

      {/* Washers, dryers and irons: their queue */}
      <QueueSection machine={machine} />

      {/* Details, to read: changed in Setup → Equipment */}
      <Section title="Details">
        <p>
          <span className="text-muted-300">Type:</span> {equipmentTypeLabel(machine.type)}
        </p>
        <p>
          <span className="text-muted-300">Status:</span> {equipmentStatusLabel(machine.status)}
        </p>
        <p>
          <span className="text-muted-300">Make and model:</span> {model || <NotSet />}
        </p>
        {typeHasCapacity(machine.type) && (
          <p>
            <span className="text-muted-300">Capacity:</span> {capacity || <NotSet />}
          </p>
        )}
        <p className="text-muted-300">
          Details and programs are set up in{' '}
          <Link to={`/equipment/${machine.id}`} className="text-accent-300 hover:text-white">
            Setup → Equipment
          </Link>
          .
        </p>
      </Section>

      {/* Programs, to read */}
      <Section title="Programs">
        {!machine.programs?.length ? (
          <p className="text-muted-300">No programs yet. Add them in Setup → Equipment.</p>
        ) : (
          pinnedFirst(machine.programs).map((program) => (
            <DetailRow key={program.name} icon={program.pinned ? Pin : Clock}>
              {programLabel(program)}
              {formatProgramSettings(program, machine.type) && <span className="text-muted-300"> · {formatProgramSettings(program, machine.type)}</span>}
            </DetailRow>
          ))
        )}
      </Section>

      {/* Notes: the machine's (James, 2026-12-11: here, not on the equipment) */}
      <NotesSection collection="equipment" record={machine} placeholder="e.g. Door seal worn, close gently" />
    </BasePage>
  );
}
