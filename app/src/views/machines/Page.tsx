import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Gauge, Pin, Settings2, Trash2 } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { RecordSection } from '../../components/ui/RecordSection';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { NotesSection } from '../../components/notes/NotesSection';
import { machineHooks } from '../../hooks/machineHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { useNow } from '../../hooks/useNow';
import { equipmentTypeLabel, formatCapacity, formatProgramSettings, makeAndModel, pinnedFirst, programLabel, typeHasCapacity } from '../../functions/equipment_functions';
import { formatTimeLeft, machineStatus, runningByMachine, stepTypeLabel } from '../../functions/process_step_functions';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import { MachineBadge } from './MachineBadge';
import { QueueSection } from './QueueSection';
import { ServicingSection } from './ServicingSection';
import { MachineDetailsForm } from './Form';
import type { MachineDetailsValues } from './Form';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { machineStatusLabel } from '../../functions/machine_functions';

// Machines → a machine (James, 2026-12-11; its own record from 2026-12-12): what it's doing (Finish), its queue, its
// details (name, equipment, status), what it gets from its equipment (type, capacity, programs: changed in
// Setup → Equipment), its servicing and notes.
export default function MachinePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const machineQuery = machineHooks.useInfo(id);
  const machine = machineQuery.data;
  const { data: runningSteps } = processStepHooks.useRunning();
  const finishStep = processStepHooks.useFinish();
  const setAutoRun = machineHooks.useSetAutoRun();
  const now = useNow();
  const updateMachine = machineHooks.useUpdate();
  const removeMachine = machineHooks.useRemove();
  const { data: allEquipment = [] } = equipmentHooks.useList();
  const { editing, setEditing, editButton } = useSectionEditing<'details'>();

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

  const status = machineStatus(machine, runningByMachine(runningSteps ?? []), now);
  const step = status.step;
  const model = makeAndModel(machine);
  const capacity = formatCapacity(machine);

  const saveDetails = async (values: MachineDetailsValues) => {
    try {
      // Out of service stops Auto Run
      if (values.status === 'out-of-service' && machine.autoRun) await setAutoRun.mutateAsync({ id: machine.id, autoRun: null, reason: 'Out of service' });
      await updateMachine.mutateAsync({ id: machine.id, changes: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Machine saved');
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${machine.name}?`,
      message: 'This can’t be undone. A machine with process steps, a queue or service records can’t be deleted: set it to Out of service instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeMachine.mutateAsync(machine.id);
    } catch {
      return;
    }
    toast.success(`${machine.name} deleted`);
    navigate('/machines');
  };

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
          <IconButton icon={Settings2} label="Open its equipment" onClick={() => navigate(`/equipment/${machine.equipmentId}`)} disabled={!machine.equipmentName} />
          <IconButton icon={Trash2} label="Delete machine" onClick={handleDelete} disabled={removeMachine.isPending} />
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

      {/* The machine's own details */}
      <Section title="Details" actions={editButton('details', 'Edit machine')}>
        {editing === 'details' ? (
          <MachineDetailsForm
            initial={{ name: machine.name, equipmentId: machine.equipmentId, status: machine.status }}
            equipment={allEquipment}
            onSubmit={saveDetails}
            onCancel={() => setEditing(null)}
            submitting={updateMachine.isPending || setAutoRun.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Name:</span> {machine.name}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {machineStatusLabel(machine.status)}
            </p>
            <p>
              <span className="text-muted-300">Equipment:</span>{' '}
              {machine.equipmentName ? (
                <Link to={`/equipment/${machine.equipmentId}`} className="text-accent-300 hover:text-white">
                  {machine.equipmentName}
                </Link>
              ) : (
                <Badge tone="danger">Missing: choose its equipment</Badge>
              )}
            </p>
          </>
        )}
      </Section>

      {/* From its equipment, to read: changed in Setup → Equipment */}
      <Section title="Equipment">
        <p>
          <span className="text-muted-300">Type:</span> {equipmentTypeLabel(machine.type)}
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
          <Link to={`/equipment/${machine.equipmentId}`} className="text-accent-300 hover:text-white">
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

      {/* Service visits and repairs (James, 2026-12-12) */}
      <ServicingSection machine={machine} />

      {/* Notes: the machine's (James, 2026-12-11: here, not on the equipment) */}
      <NotesSection collection="machines" record={machine} placeholder="e.g. Door seal worn, close gently" />

      <RecordSection timestamp={machine.timestamp} createdBy={machine.createdBy} updatedBy={machine.updatedBy} />
    </BasePage>
  );
}
