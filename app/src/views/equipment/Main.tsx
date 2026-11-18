import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Wrench } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { EQUIPMENT_STATUS_OPTIONS, EQUIPMENT_TYPE_OPTIONS, equipmentTypeLabel } from '../../functions/equipment_functions';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { useNow } from '../../hooks/useNow';
import { machineStatus, runningByEquipment } from '../../functions/process_step_functions';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { EquipmentDetailsForm } from './Form';
import type { EquipmentDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const equipment = equipmentHooks.useList();
  const createEquipment = equipmentHooks.useCreate();
  // Live: which machines are running right now
  const { data: runningSteps } = processStepHooks.useRunning();
  const running = useMemo(() => runningByEquipment(runningSteps ?? []), [runningSteps]);
  const now = useNow();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setType('');
      setStatus('');
    }
    setShowFilter(!showFilter);
  };

  // New equipment starts with its details; programs and notes are added on its page
  const handleAdd = async (details: EquipmentDetailsValues) => {
    let created;
    try {
      created = await createEquipment.mutateAsync({ ...details, programs: [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add its programs below.`);
    navigate(`/equipment/${created.id}`);
  };

  return (
    <Page
      title="Equipment"
      icon={Wrench}
      actions={
        <>
          <IconButton icon={Plus} label="Add equipment" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New equipment</p>
            <EquipmentDetailsForm
              initial={{ name: '', type: 'washer', status: 'available', make: '', model: '', capacityLoads: null, capacityKg: null }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add equipment"
              submitting={createEquipment.isPending}
            />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input
                type="search"
                placeholder="Name, make, model or program…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <FieldRow>
              <Field label="Type">
                <Select placeholder="All" options={EQUIPMENT_TYPE_OPTIONS} value={type} onChange={(e) => setType(e.target.value)} />
              </Field>
              <Field label="Status">
                <Select placeholder="All" options={EQUIPMENT_STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      {!adding && (
        <DataList
          query={equipment}
          getKey={(machine) => machine.id}
          filter={(machine) =>
            matchesSearch(
              search,
              machine.name,
              machine.make,
              machine.model,
              equipmentTypeLabel(machine.type),
              ...machine.programs.map((program) => program.name),
            ) &&
            (!type || machine.type === type) &&
            (!status || machine.status === status)
          }
          empty={<EmptyState icon={Wrench} title="No equipment yet" message="Add a machine with the + button at the top." />}
          noMatchMessage="No equipment matches your search or filters."
          renderItem={(machine) => (
            <Card
              equipment={machine}
              status={machineStatus(machine, running, now)}
              expanded={expandedId === machine.id}
              onToggle={() => setExpandedId((current) => (current === machine.id ? null : machine.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
