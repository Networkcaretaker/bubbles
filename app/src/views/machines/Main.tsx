import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Gauge, Plus, Search } from 'lucide-react';
import type { MachineInfo } from '../../types/machine_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section, Tile } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { Input, Select } from '../../components/ui/Form';
import { EmptyState } from '../../components/ui/States';
import { matchesSearch } from '../../lib/search';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { EQUIPMENT_TYPE_OPTIONS, equipmentTypeLabel, formatCapacity, queueKindOf } from '../../functions/equipment_functions';
import { formatStepTime, formatTimeLeft, machineStatus, runningByMachine, stepTypeLabel } from '../../functions/process_step_functions';
import type { MachineStatus } from '../../functions/process_step_functions';
import { labelFrom, plural } from '../../functions/shared_functions';
import { batchLabel, itemCount, machineQueue } from '../../functions/batch_functions';
import type { Batch } from '../../types/batch_interface';
import { workOrderName } from '../../functions/work_order_functions';
import { machineHooks } from '../../hooks/machineHooks';
import { processStepHooks } from '../../hooks/processStepHooks';
import { batchHooks } from '../../hooks/batchHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { useNow } from '../../hooks/useNow';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { QueuePanel } from './QueuePanel';
import { MachineDetailsForm } from './Form';
import type { MachineDetailsValues } from './Form';
import { equipmentHooks } from '../../hooks/equipmentHooks';
import { MachineBadge } from './MachineBadge';
import Card, { StepBatches } from './Card';
import type { DescribeBatch } from './Card';

// Status filter: free, running (overrunning too) or out of service
const STATE_OPTIONS: { value: MachineStatus['state']; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'running', label: 'Running' },
  { value: 'out-of-service', label: 'Out of service' },
];

// Washers first, then dryers, irons…, each by name
const typeOrder = (machine: MachineInfo) => EQUIPMENT_TYPE_OPTIONS.findIndex((option) => option.value === machine.type);

// Every machine at a glance: free, running (what's in it, who, when it ends) or out of service. Updates live as
// steps are started and finished anywhere; the countdowns tick every minute.
export default function Main() {
  const equipmentQuery = machineHooks.useInfoList();
  const runningQuery = processStepHooks.useRunning();
  const finishStep = processStepHooks.useFinish();
  const batchesQuery = batchHooks.useList();
  const setAutoRun = machineHooks.useSetAutoRun();
  const { data: clients = [] } = clientHooks.useList();
  const { data: clientJobs = [] } = clientJobHooks.useList();
  const now = useNow();
  const navigate = useNavigate();
  const createMachine = machineHooks.useCreate();
  const { data: allEquipment = [] } = equipmentHooks.useList();
  // Add machine (James, 2026-12-12); Equipment → a setup → + opens it with ?new=1&equipmentId=…
  const [searchParams, setSearchParams] = useSearchParams();
  const [adding, setAdding] = useState(() => searchParams.get('new') === '1');
  const startEquipmentId = searchParams.get('equipmentId') ?? '';
  const closeAdding = () => {
    setAdding(false);
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams);
      ['new', 'equipmentId'].forEach((key) => next.delete(key));
      setSearchParams(next, { replace: true });
    }
  };
  const handleAdd = async (values: MachineDetailsValues) => {
    let created;
    try {
      created = await createMachine.mutateAsync({ ...values, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    navigate(`/machines/${created.id}`);
  };

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'type', 'state']);
  const { q: search, type, state } = filters.values;
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('machines');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('machines');

  const equipment = useMemo(
    () => [...(equipmentQuery.data ?? [])].sort((a, b) => typeOrder(a) - typeOrder(b) || a.name.localeCompare(b.name)),
    [equipmentQuery.data],
  );
  const running = useMemo(() => runningByMachine(runningQuery.data ?? []), [runningQuery.data]);
  const batches = useMemo(() => batchesQuery.data ?? [], [batchesQuery.data]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobById = useMemo(() => new Map(clientJobs.map((job) => [job.id, job])), [clientJobs]);

  // Auto Run changes things on the server (James, 2026-12-11, as the Laundry app's Machines): follow when a step starts
  // or finishes, and check every 30 s while any machine is on Auto Run
  const anyAuto = equipment.some((machine) => machine.autoRun);
  const runningIds = (runningQuery.data ?? []).map((step) => step.id).join();
  const { refetch: refetchEquipment } = equipmentQuery;
  const { refetch: refetchBatches } = batchesQuery;
  useEffect(() => {
    refetchEquipment();
    refetchBatches();
  }, [runningIds, refetchEquipment, refetchBatches]);
  useEffect(() => {
    if (!anyAuto) return;
    const timer = window.setInterval(() => {
      refetchEquipment();
      refetchBatches();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [anyAuto, refetchEquipment, refetchBatches]);

  // How many batches are waiting in a washer's, dryer's or iron's queue
  const queuedOn = (machine: MachineInfo) => {
    const kind = queueKindOf(machine.type);
    return kind ? machineQueue(batches, machine.id, kind).length : 0;
  };
  // A queued batch: "Babiana · 2 loads · Cotton 60"
  const describeQueued = (batch: Batch) =>
    [
      workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId)),
      batch.queue && batch.queue.kind !== 'iron' ? plural(batch.queue.loads, 'load') : plural(itemCount(batch.itemLines ?? []), 'item'),
      batch.queue?.machineProgram,
    ]
      .filter(Boolean)
      .join(' · ');

  const statusOf = (machine: MachineInfo) => machineStatus(machine, running, now);
  const hanging = (runningQuery.data ?? []).filter((step) => step.type === 'hang-dry');
  const count = (wanted: MachineStatus['state']) => equipment.filter((machine) => statusOf(machine).state === wanted).length;

  const describeBatch: DescribeBatch = (batchId) => {
    const batch = batchById.get(batchId);
    if (!batch) return undefined;
    return { id: batch.id, label: `${batchLabel(batch)} · ${workOrderName(jobById.get(batch.clientJobId), clientNames.get(batch.clientId))}` };
  };
  // What a machine is doing ("Washing · ends 14:20 (in 25 min)"), or its type and capacity when it isn't running
  // …and how many are queued (James, 2026-12-11)
  const lineOf = (machine: MachineInfo, status: MachineStatus) => {
    const queued = queuedOn(machine);
    return [
      status.step ? `${stepTypeLabel(status.step.type)} · ${formatTimeLeft(status, now)}` : [equipmentTypeLabel(machine.type), formatCapacity(machine)].filter(Boolean).join(' · '),
      queued ? `${queued} queued` : '',
      machine.autoRun ? 'Auto Run' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };

  // Finishing a machine on Auto Run also stops Auto Run, as in the Laundry app
  const finish = async (stepId: string, label: string) => {
    const auto = equipment.find((machine) => machine.autoRun && running.get(machine.id)?.id === stepId);
    if (auto) {
      const confirmed = await confirmDialog({
        title: `${auto.name}: finished?`,
        message: 'This also stops Auto Run.',
        confirmLabel: 'Finish and stop',
      });
      if (!confirmed) return;
      try {
        await setAutoRun.mutateAsync({ id: auto.id, autoRun: null, reason: 'Finished by hand' });
      } catch {
        return;
      }
    }
    try {
      await finishStep.mutateAsync(stepId);
    } catch {
      return;
    }
    toast.success(`${label} finished`);
  };

  const summary = [
    search && `“${search}”`,
    type && labelFrom<string>(EQUIPMENT_TYPE_OPTIONS, type),
    state && labelFrom<string>(STATE_OPTIONS, state),
  ].filter((part): part is string => Boolean(part));

  // Search also finds what's in a machine and who started it
  const listFilter = (machine: MachineInfo) => {
    const status = statusOf(machine);
    const step = status.step;
    return (
      matchesSearch(
        search,
        machine.name,
        equipmentTypeLabel(machine.type),
        step?.operator.name,
        step?.machineProgram,
        ...(step?.batches.map((entry) => describeBatch(entry.batchId)?.label) ?? []),
      ) &&
      (!type || machine.type === type) &&
      (!state || status.state === state)
    );
  };
  const empty = <EmptyState icon={Gauge} title="No machines yet" message="Add a machine with the + button. Its type and programs come from Setup → Equipment." />;
  const noMatchMessage = 'No machines match your search or filters.';
  const columns = tableColumns(statusOf, lineOf, describeBatch, finish, finishStep.isPending, queuedOn);
  // The list in type order (DataList shows its query's data as it is)
  const listQuery = { ...equipmentQuery, data: equipmentQuery.data ? equipment : undefined };

  return (
    <Page
      title="Machines"
      icon={Gauge}
      subtitle={<FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Add machine" active={adding} onClick={() => (adding ? closeAdding() : setAdding(true))} />
          <ViewSwitcher view={view} views={views} onChange={setView} />
          <IconButton
            icon={Search}
            label="Search and filter"
            active={showFilter}
            dot={filters.active && !showFilter}
            onClick={() => setShowFilter(!showFilter)}
          />
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New machine</p>
            <MachineDetailsForm
              initial={{ name: '', equipmentId: startEquipmentId, status: 'available' }}
              equipment={allEquipment}
              onSubmit={handleAdd}
              onCancel={closeAdding}
              submitLabel="Add machine"
              submitting={createMachine.isPending}
            />
          </div>
        </Panel>
      )}

      {showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Machine, batch or operator…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={EQUIPMENT_TYPE_OPTIONS} value={type} onChange={(e) => filters.set('type', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STATE_OPTIONS} value={state} onChange={(e) => filters.set('state', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {equipment.length > 0 && (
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
      )}

      {view === 'table' && (
        <DataTable
          query={listQuery}
          getKey={(machine) => machine.id}
          columns={table.visible(columns)}
          rowLink={(machine) => `/machines/${machine.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {view !== 'table' && (
        <DataList
          query={listQuery}
          getKey={(machine) => machine.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(machine) => {
            const status = statusOf(machine);
            return view === 'tiles' ? (
              <Tile
                to={`/machines/${machine.id}`}
                title={machine.name}
                subtitle={status.step ? stepTypeLabel(status.step.type) : equipmentTypeLabel(machine.type)}
                avatar={<Avatar name={machine.name} />}
                badge={<MachineBadge status={status} />}
              />
            ) : (
              <Card
                machine={machine}
                status={status}
                line={lineOf(machine, status)}
                describeBatch={describeBatch}
                onFinish={finish}
                finishing={finishStep.isPending}
                expanded={expandedId === machine.id}
                onToggle={() => setExpandedId((current) => (current === machine.id ? null : machine.id))}
                queue={(() => {
                  const kind = queueKindOf(machine.type);
                  return kind ? (
                    <QueuePanel
                      machine={machine}
                      kind={kind}
                      machines={equipment.filter((other) => queueKindOf(other.type) === kind)}
                      batches={batches}
                      step={running.get(machine.id)}
                      describe={describeQueued}
                    />
                  ) : undefined;
                })()}
              />
            );
          }}
        />
      )}

      {/* Hang drying uses no machine; what's hanging and when it should be dry */}
      {hanging.length > 0 && (
        <Section title={`Hang drying (${hanging.length})`}>
          {hanging.map((step) => {
            const minutesLeft = step.expectedEndAt ? (new Date(step.expectedEndAt).getTime() - now.getTime()) / 60_000 : null;
            const overdue = minutesLeft !== null && minutesLeft < 0;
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

// Table view (desktop only): a row opens the machine's page; batches and Finish work on their own.
function tableColumns(
  statusOf: (machine: MachineInfo) => MachineStatus,
  lineOf: (machine: MachineInfo, status: MachineStatus) => string,
  describeBatch: DescribeBatch,
  onFinish: (stepId: string, label: string) => void,
  finishing: boolean,
  queuedOn: (machine: MachineInfo) => number,
): TableColumn<MachineInfo>[] {
  const none = <span className="text-muted-300">–</span>;
  return [
    {
      key: 'name',
      header: 'Machine',
      sortValue: (machine) => machine.name,
      render: (machine) => (
        <div className="flex items-center gap-2">
          <Avatar name={machine.name} size="sm" />
          <span className="font-medium text-white">{machine.name}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortValue: (machine) => typeOrder(machine), render: (machine) => equipmentTypeLabel(machine.type) },
    { key: 'capacity', header: 'Capacity', render: (machine) => formatCapacity(machine) || none },
    {
      key: 'doing',
      header: 'Doing',
      render: (machine) => {
        const status = statusOf(machine);
        if (!status.step) return none;
        const overrunning = status.minutesLeft !== null && status.minutesLeft !== undefined && status.minutesLeft < 0;
        return (
          <span className={overrunning ? 'text-danger-300' : ''}>
            {lineOf(machine, status)}
            {status.step.machineProgram ? <span className="text-muted-300"> · {status.step.machineProgram}</span> : null}
          </span>
        );
      },
    },
    {
      key: 'batches',
      header: 'Batches',
      render: (machine) => {
        const step = statusOf(machine).step;
        return step ? <StepBatches step={step} describeBatch={describeBatch} /> : none;
      },
    },
    {
      key: 'queue',
      header: 'Queue',
      sortValue: (machine) => queuedOn(machine),
      render: (machine) => (queueKindOf(machine.type) ? queuedOn(machine) || none : none),
    },
    {
      key: 'operator',
      header: 'Operator',
      sortValue: (machine) => statusOf(machine).step?.operator.name,
      render: (machine) => statusOf(machine).step?.operator.name ?? none,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (machine) => statusOf(machine).state,
      render: (machine) => <MachineBadge status={statusOf(machine)} />,
    },
    {
      key: 'finish',
      header: 'Finish',
      render: (machine) => {
        const step = statusOf(machine).step;
        if (!step) return null;
        return (
          <button
            type="button"
            onClick={() => onFinish(step.id, `${machine.name}: ${stepTypeLabel(step.type).toLowerCase()}`)}
            disabled={finishing}
            className="flex items-center gap-1 rounded border border-accent-500 bg-brand-800/70 px-2 py-0.5 text-xs font-medium text-accent-400 transition-colors hover:border-accent-300 hover:text-accent-200 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" /> Finish
          </button>
        );
      },
    },
  ];
}
