import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Copy, Gauge, Pin, Trash2, Wrench, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import type { Equipment } from '../../types/equipment_interface';
import { equipmentStatusLabel, equipmentTypeLabel, formatCapacity, formatProgramSettings, makeAndModel, pinnedFirst, programLabel, typeHasCapacity } from '../../functions/equipment_functions';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { EquipmentDetailsForm, EquipmentProgramsForm } from './Form';
import type { EquipmentDetailsValues } from './Form';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { processStepHooks } from '../../hooks/processStepHooks';
import { useNow } from '../../hooks/useNow';
import { formatTimeLeft, machineStatus, runningByEquipment, stepTypeLabel } from '../../functions/process_step_functions';
import { MachineBadge } from '../machines/MachineBadge';

type EditingSection = 'details' | 'programs';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const equipmentQuery = equipmentHooks.useOne(id);
  const equipment = equipmentQuery.data;
  const updateEquipment = equipmentHooks.useUpdate();
  const removeEquipment = equipmentHooks.useRemove();
  const createEquipment = equipmentHooks.useCreate();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();
  const [copying, setCopying] = useState(false);
  // Live: is it running right now?
  const { data: runningSteps } = processStepHooks.useRunning();
  const now = useNow();

  const backButton = <IconButton icon={ArrowLeft} label="Back to equipment" onClick={() => navigate('/equipment')} />;

  if (equipmentQuery.isLoading) {
    return (
      <BasePage title="Equipment" icon={Wrench} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (equipmentQuery.error || !equipment) {
    return (
      <BasePage title="Equipment" icon={Wrench} actions={backButton}>
        <ErrorState message={equipmentQuery.error?.message ?? 'Equipment not found.'} onRetry={() => equipmentQuery.refetch()} />
      </BasePage>
    );
  }

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<Equipment, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateEquipment.mutateAsync({ id: equipment.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${equipment.name}?`,
      message: 'This can’t be undone. If it’s only broken or being repaired, set it to Out of service instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeEquipment.mutateAsync(equipment.id);
    } catch {
      return;
    }
    toast.success(`${equipment.name} deleted`);
    navigate('/equipment');
  };

  // Copy: new equipment with these details (editable) plus the same programs (notes stay with the original)
  const handleCopy = async (details: EquipmentDetailsValues) => {
    let created;
    try {
      created = await createEquipment.mutateAsync({ ...details, programs: equipment.programs, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} created from ${equipment.name}`);
    setCopying(false);
    setEditing(null);
    navigate(`/equipment/${created.id}`);
  };

  const detailsInitial: EquipmentDetailsValues = {
    name: equipment.name,
    type: equipment.type,
    status: equipment.status,
    make: equipment.make ?? '',
    model: equipment.model ?? '',
    capacityLoads: equipment.capacityLoads ?? null,
    capacityKg: equipment.capacityKg ?? null,
  };

  if (copying) {
    return (
      <BasePage
        title={`Copy of ${equipment.name}`}
        icon={Wrench}
        actions={<IconButton icon={X} label="Cancel copy" active onClick={() => setCopying(false)} />}
      >
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New equipment</p>
            <p className="text-xs text-accent-200">Copies the details below, plus the programs from {equipment.name}. Notes aren't copied.</p>
            <EquipmentDetailsForm
              initial={{ ...detailsInitial, name: `${equipment.name} (copy)` }}
              onSubmit={handleCopy}
              onCancel={() => setCopying(false)}
              submitLabel="Create copy"
              submitting={createEquipment.isPending}
            />
          </div>
        </Panel>
      </BasePage>
    );
  }

  const model = makeAndModel(equipment);
  const status = machineStatus(equipment, runningByEquipment(runningSteps ?? []), now);
  const capacity = formatCapacity(equipment);

  return (
    <BasePage
      title={equipment.name}
      icon={Wrench}
      actions={
        <>
          <IconButton icon={Gauge} label="Open the machine" onClick={() => navigate(`/machines/${equipment.id}`)} />
          <IconButton icon={Copy} label="Copy equipment" onClick={() => setCopying(true)} />
          <IconButton icon={Trash2} label="Delete equipment" onClick={handleDelete} disabled={removeEquipment.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={equipment.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{equipment.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">
              {[equipmentTypeLabel(equipment.type), model].filter(Boolean).join(' · ')}
            </p>
          </div>
          <MachineBadge status={status} />
        </div>
        {status.step && (
          <Link to={`/machines/${equipment.id}`} className="block pt-2 text-xs text-accent-100 hover:text-white">
            {stepTypeLabel(status.step.type)}
            {status.step.machineProgram ? ` · ${status.step.machineProgram}` : ''} · {formatTimeLeft(status, now)} · {status.step.operator.name}
          </Link>
        )}
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <EquipmentDetailsForm
            initial={detailsInitial}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateEquipment.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Type:</span> {equipmentTypeLabel(equipment.type)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {equipmentStatusLabel(equipment.status)}
            </p>
            <p>
              <span className="text-muted-300">Make and model:</span> {model || <NotSet />}
            </p>
            {/* Irons don't take loads */}
            {typeHasCapacity(equipment.type) && (
              <p>
                <span className="text-muted-300">Capacity:</span> {capacity || <NotSet />}
              </p>
            )}
          </>
        )}
      </Section>

      {/* Programs */}
      <Section title="Programs" actions={editButton('programs', 'Edit programs')}>
        {editing === 'programs' ? (
          <EquipmentProgramsForm
            initial={equipment.programs ?? []}
            type={equipment.type}
            onSubmit={(programs) => save({ programs }, 'Programs saved')}
            onCancel={() => setEditing(null)}
            submitting={updateEquipment.isPending}
          />
        ) : !equipment.programs?.length ? (
          <p className="text-muted-300">No programs yet. Use the pencil to add the machine's programs or settings.</p>
        ) : (
          pinnedFirst(equipment.programs).map((program) => (
            <DetailRow key={program.name} icon={program.pinned ? Pin : Clock}>
              {programLabel(program)}
              {formatProgramSettings(program, equipment.type) && (
                <span className="text-muted-300"> · {formatProgramSettings(program, equipment.type)}</span>
              )}
            </DetailRow>
          ))
        )}
      </Section>

      {/* Notes and the queue are on the machine's page (Machines → a machine, James 2026-12-11) */}

      <RecordSection timestamp={equipment.timestamp} createdBy={equipment.createdBy} updatedBy={equipment.updatedBy} />
    </BasePage>
  );
}
