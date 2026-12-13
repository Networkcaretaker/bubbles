import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Copy, Gauge, Pin, Plus, Trash2, Wrench, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import type { Equipment } from '../../types/equipment_interface';
import { equipmentTypeLabel, formatCapacity, formatProgramSettings, makeAndModel, pinnedFirst, programLabel, typeHasCapacity } from '../../functions/equipment_functions';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { EquipmentDetailsForm, EquipmentProgramsForm } from './Form';
import type { EquipmentDetailsValues } from './Form';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { machineHooks } from '../../hooks/machineHooks';
import { machineStatusLabel } from '../../functions/machine_functions';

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
  // The machines that use it (James, 2026-12-12)
  const { data: allMachines = [] } = machineHooks.useList();
  const machines = allMachines.filter((machine) => machine.equipmentId === id);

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
      message: 'This can’t be undone. Equipment used by a machine can’t be deleted.',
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

  // Copy: new equipment with these details (editable) plus the same programs
  const handleCopy = async (details: EquipmentDetailsValues) => {
    let created;
    try {
      created = await createEquipment.mutateAsync({ ...details, programs: equipment.programs });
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
            <p className="text-xs text-accent-200">Copies the details below, plus the programs from {equipment.name}.</p>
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
  const capacity = formatCapacity(equipment);

  return (
    <BasePage
      title={equipment.name}
      icon={Wrench}
      actions={
        <>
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
          <Badge tone={machines.length ? 'brand' : 'muted'}>{machines.length ? `${machines.length} ${machines.length === 1 ? 'machine' : 'machines'}` : 'No machines'}</Badge>
        </div>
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

      {/* The machines set up like this (James, 2026-12-12); status, queue, servicing and notes are on each machine */}
      <Section
        title={`Machines${machines.length ? ` (${machines.length})` : ''}`}
        actions={<IconButton icon={Plus} label="Add a machine like this" onClick={() => navigate(`/machines?new=1&equipmentId=${equipment.id}`)} />}
      >
        {machines.length === 0 ? (
          <p className="text-muted-300">No machines use this yet. Use + to add one.</p>
        ) : (
          machines.map((machine) => (
            <Link key={machine.id} to={`/machines/${machine.id}`} className="flex items-center gap-2 hover:text-accent-300">
              <Gauge className="h-3 w-3 shrink-0" />
              <span className="font-medium">{machine.name}</span>
              <span className="text-muted-300">· {machineStatusLabel(machine.status)}</span>
            </Link>
          ))
        )}
      </Section>

      <RecordSection timestamp={equipment.timestamp} createdBy={equipment.createdBy} updatedBy={equipment.updatedBy} />
    </BasePage>
  );
}
