import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Wrench } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { CountCell, DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { labelFrom } from '../../functions/shared_functions';
import type { Equipment } from '../../types/equipment_interface';
import { formatCapacity, makeAndModel } from '../../functions/equipment_functions';
import type { MachineStatus } from '../../functions/process_step_functions';
import { MachineBadge } from '../machines/MachineBadge';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('equipment');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('equipment');

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'type', 'status']);
  const { q: search, type, status } = filters.values;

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

  const summary = [
    search && `“${search}”`,
    type && labelFrom<string>(EQUIPMENT_TYPE_OPTIONS, type),
    status && labelFrom<string>(EQUIPMENT_STATUS_OPTIONS, status),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (machine: Equipment) =>
    matchesSearch(
      search,
      machine.name,
      machine.make,
      machine.model,
      equipmentTypeLabel(machine.type),
      ...machine.programs.flatMap((program) => [program.name, program.cycle ?? '']),
    ) &&
    (!type || machine.type === type) &&
    (!status || machine.status === status);
  const empty = <EmptyState icon={Wrench} title="No equipment yet" message="Add a machine with the + button at the top." />;
  const noMatchMessage = 'No equipment matches your search or filters.';
  const columns = (tableColumns((machine) => machineStatus(machine, running, now)));

  return (
    <Page
      title="Equipment"
      icon={Wrench}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add equipment" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton
              icon={Search}
              label="Search and filter"
              active={showFilter}
              dot={filters.active && !showFilter}
              onClick={() => setShowFilter(!showFilter)}
            />
          )}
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
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Name, make, model or program…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={EQUIPMENT_TYPE_OPTIONS} value={type} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={EQUIPMENT_STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={equipment}
          getKey={(machine) => machine.id}
          columns={table.visible(columns)}
          rowLink={(machine) => `/equipment/${machine.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={equipment}
          getKey={(machine) => machine.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(machine) =>
            view === 'tiles' ? (
              <Tile
                to={`/equipment/${machine.id}`}
                title={machine.name}
                subtitle={equipmentTypeLabel(machine.type)}
                avatar={<Avatar name={machine.name} />}
                badge={<MachineBadge status={machineStatus(machine, running, now)} />}
              />
            ) : (
              <Card
                equipment={machine}
                status={machineStatus(machine, running, now)}
                expanded={expandedId === machine.id}
                onToggle={() => setExpandedId((current) => (current === machine.id ? null : machine.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the machine. Status is live: free, running or out of service.
function tableColumns(status: (machine: Equipment) => MachineStatus): TableColumn<Equipment>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (machine) => machine.name,
      render: (machine) => (
        <div className="flex items-center gap-2">
          <Avatar name={machine.name} size="sm" />
          <span className="font-medium text-white">{machine.name}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortValue: (machine) => equipmentTypeLabel(machine.type), render: (machine) => equipmentTypeLabel(machine.type) },
    { key: 'model', header: 'Make and model', sortValue: (machine) => makeAndModel(machine), render: (machine) => makeAndModel(machine) || <span className="text-muted-300">–</span> },
    { key: 'capacity', header: 'Capacity', render: (machine) => formatCapacity(machine) || <span className="text-muted-300">–</span> },
    {
      key: 'programs',
      header: 'Programs',
      className: 'text-center',
      sortValue: (machine) => machine.programs.length,
      render: (machine) => <CountCell count={machine.programs.length} />,
    },
    { key: 'status', header: 'Status', render: (machine) => <MachineBadge status={status(machine)} /> },
  ];
}
