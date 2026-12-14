import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Building2, CalendarClock, ClipboardList, Package, Trash2 } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import type { WorkOrder, WorkOrderStatus } from '../../types/work_order_interface';
import { formatDate, formatIcon, plural } from '../../functions/shared_functions';
import { serviceCategoryLabel } from '../../functions/catalog_functions';
import {
  WORK_ORDER_STATUS_TONES,
  bagLabels,
  datesForStatus,
  dueState,
  formatDueDate,
  nextStatus,
  statusSteps,
  workOrderName,
  workOrderNumber,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';
import { DueBadge } from './DueBadge';
import BatchesSection from './BatchesSection';
import ChargesSection from './ChargesSection';
import ExpectedSection from './ExpectedSection';
import LabelsSection from './LabelsSection';
import OutsourcingSection from './OutsourcingSection';
import { BagsView } from './BagsView';
import { TimingWarnings } from './TimingWarnings';
import { batchHooks } from '../../hooks/batchHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { serviceHooks } from '../../hooks/catalogHooks';
import { useCurrentUserRef } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { JobIcon } from '../client-jobs/Card';
import { DatesForm, QuantitiesForm, ServicesForm, StatusForm } from './Form';
import TripsSection from './TripsSection';
import InvoiceSection from './InvoiceSection';
import { useSectionEditing } from '../../hooks/useSectionEditing';

type EditingSection = 'status' | 'dates' | 'quantities' | 'services';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const orderQuery = workOrderHooks.useOne(id);
  const order = orderQuery.data;
  const { data: client } = clientHooks.useOne(order?.clientId);
  const { data: clientJob } = clientJobHooks.useOne(order?.clientJobId);
  const { data: services = [] } = serviceHooks.useList();
  const updateOrder = workOrderHooks.useUpdate();
  const { data: orderBatches = [] } = batchHooks.useForWorkOrder(id);
  const removeOrder = workOrderHooks.useRemove();
  const me = useCurrentUserRef();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();

  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);

  const backButton = <IconButton icon={ArrowLeft} label="Back to work orders" onClick={() => navigate('/work-orders')} />;

  if (orderQuery.isLoading) {
    return (
      <BasePage title="Work Order" icon={ClipboardList} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (orderQuery.error || !order) {
    return (
      <BasePage title="Work Order" icon={ClipboardList} actions={backButton}>
        <ErrorState message={orderQuery.error?.message ?? 'Work order not found.'} onRetry={() => orderQuery.refetch()} />
      </BasePage>
    );
  }

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<WorkOrder, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateOrder.mutateAsync({ id: order.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  // Moving to Received, Ready or Collected / Delivered also records when, if not already set. Received also records
  // who: the signed-in user (James 2026-12-10), if no one is recorded yet.
  const saveStatus = (status: WorkOrderStatus) =>
    save(
      { status, ...datesForStatus(order, status), ...(status === 'received' && !order.receivedBy && me ? { receivedBy: me } : {}) },
      `Status: ${workOrderStatusLabel(status)}`,
    );

  // This order's own steps (pickups start Scheduled, deliveries go out), and a quick button to the next one
  const steps = statusSteps(order.logistics);
  const currentIndex = steps.indexOf(order.status);
  const next = nextStatus(order);
  const name = workOrderName(clientJob, client?.name);
  const labels = bagLabels(name, order.bagsCount);

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${workOrderNumber(order)}?`,
      message: 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeOrder.mutateAsync(order.id);
    } catch {
      return;
    }
    toast.success(`${workOrderNumber(order)} deleted`);
    navigate('/work-orders');
  };

  const serviceIds = order.serviceIds ?? [];

  return (
    <BasePage
      title={workOrderNumber(order)}
      icon={ClipboardList}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete work order" onClick={handleDelete} disabled={removeOrder.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <JobIcon job={{ jobType: clientJob?.jobType ?? 'residential' }} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{name}</p>
            <p className="truncate text-xs font-medium text-accent-300">
              {workOrderNumber(order)} · {order.reference}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>
            <DueBadge state={dueState(order)} />
          </div>
        </div>
      </Panel>

      {/* Hang-dry or outsourced items close to the due day */}
      <TimingWarnings order={order} batches={orderBatches} />

      {/* Status */}
      <Section title="Status" actions={editButton('status', 'Change status')}>
        {editing === 'status' ? (
          <StatusForm initial={order.status} onSubmit={saveStatus} onCancel={() => setEditing(null)} submitting={updateOrder.isPending} />
        ) : (
          <>
            {/* Progress steps */}
            <div className="flex gap-1">
              {steps.map((step, index) => (
                <div
                  key={step}
                  title={workOrderStatusLabel(step)}
                  className={`h-2 flex-1 rounded-full ${index <= currentIndex ? 'bg-accent-400' : 'bg-brand-800/70'}`}
                />
              ))}
            </div>
            <p>
              <span className="text-muted-300">Now:</span> <span className="font-bold">{workOrderStatusLabel(order.status)}</span>
              {next && (
                <span className="text-muted-300">
                  {' '}
                  · next: {workOrderStatusLabel(next)}
                </span>
              )}
            </p>
            {next && (
              <button
                type="button"
                onClick={() => saveStatus(next)}
                disabled={updateOrder.isPending}
                className="mt-1 w-full rounded-md border border-accent-500 bg-gradient-to-t from-accent-700 to-accent-500 px-4 py-2 text-sm font-medium text-accent-50 hover:from-accent-600 hover:to-accent-400 disabled:opacity-50"
              >
                Mark as {workOrderStatusLabel(next)}
              </button>
            )}
          </>
        )}
      </Section>

      {/* Client (fixed once created) */}
      <Section title="Client">
        {client ? (
          <Link to={`/clients/${client.id}`} className="flex items-center gap-2 font-bold hover:text-accent-300">
            <Building2 className="h-3 w-3 shrink-0" />
            {client.name}
          </Link>
        ) : (
          <p className="text-muted-300">Unknown client</p>
        )}
        {clientJob ? (
          <Link to={`/client-jobs/${clientJob.id}`} className="flex items-center gap-2 font-bold hover:text-accent-300">
            <Briefcase className="h-3 w-3 shrink-0" />
            {formatIcon(clientJob.jobType)} {clientJob.name}
          </Link>
        ) : (
          <p className="text-muted-300">Unknown client job</p>
        )}
      </Section>

      {/* Dates */}
      <Section title="Dates" actions={editButton('dates', 'Edit dates')}>
        {editing === 'dates' ? (
          <DatesForm
            initial={{
              arrivalDate: order.arrivalDate ?? null,
              dueDate: order.dueDate,
              dateReceived: order.dateReceived ?? null,
              dateReady: order.dateReady ?? null,
              dateHandedOver: order.dateHandedOver ?? null,
            }}
            onSubmit={(values) => save(values, 'Dates saved')}
            onCancel={() => setEditing(null)}
            submitting={updateOrder.isPending}
          />
        ) : (
          <>
            {(order.arrivalDate || order.status === 'scheduled') && (
              <DetailRow icon={CalendarClock}>
                {order.logistics === 'collection' || order.logistics === 'both' ? 'Pickup' : 'Drop-off'} {formatDueDate(order.arrivalDate ?? undefined) || 'day not set'}
              </DetailRow>
            )}
            <DetailRow icon={CalendarClock}>
              <span className="font-bold">Due {formatDueDate(order.dueDate) || '—'}</span>
            </DetailRow>
            <DetailRow icon={CalendarClock}>
              Received {order.dateReceived ? formatDate(order.dateReceived) : '—'}
              {order.receivedBy && ` by ${order.receivedBy.name}`}
            </DetailRow>
            <DetailRow icon={CalendarClock}>Ready {order.dateReady ? formatDate(order.dateReady) : '—'}</DetailRow>
            <DetailRow icon={CalendarClock}>
              {order.status === 'delivered' ? 'Delivered' : order.status === 'collected' ? 'Collected' : 'Handed back'}{' '}
              {order.dateHandedOver ? formatDate(order.dateHandedOver) : '—'}
            </DetailRow>
          </>
        )}
      </Section>

      {/* Collection and delivery: the choice and its trips (Phase 9b) */}
      <TripsSection order={order} />

      {/* Bags and items */}
      <Section title="Bags and items" actions={editButton('quantities', 'Edit bags and items')}>
        {editing === 'quantities' ? (
          <QuantitiesForm
            initial={{ bagsCount: order.bagsCount ?? null, itemsCount: order.itemsCount ?? null }}
            onSubmit={(values) => save(values, 'Bags and items saved')}
            onCancel={() => setEditing(null)}
            submitting={updateOrder.isPending}
          />
        ) : (
          <>
            <DetailRow icon={Package}>
              {order.bagsCount != null ? plural(order.bagsCount, 'bag') : 'Bags not counted yet'} ·{' '}
              {order.itemsCount != null ? plural(order.itemsCount, 'item') : 'items not counted yet'}
            </DetailRow>
            {/* Bag labels (tap one to see its items) and the total counted in the batches */}
            <BagsView
              order={order}
              batches={orderBatches}
              labels={labels}
              onSetItems={(count) => save({ itemsCount: count }, `Items set to ${count}`)}
              saving={updateOrder.isPending}
            />
          </>
        )}
      </Section>

      {/* Batches: how the laundry is processed */}
      <BatchesSection order={order} clientJob={clientJob} name={name} />

      {/* Sent to vendors (James, 2026-12-14): only shown when something has been */}
      <OutsourcingSection order={order} batches={orderBatches} />

      {/* What the order charges (Phase 8d): suggested from the batches, then confirmed */}
      <ChargesSection order={order} batches={orderBatches} />

      {/* Its invoice (Phase 10a), issued from the confirmed charges */}
      <InvoiceSection order={order} />

      {/* Expected (from a copy, later a quote) against what the batches counted */}
      <ExpectedSection order={order} />

      {/* Every label for the order: intake bags and packages */}
      <LabelsSection order={order} batches={orderBatches} clientJob={clientJob} clientName={client?.name} name={name} />

      {/* Services */}
      <Section title={`Services${serviceIds.length ? ` (${serviceIds.length})` : ''}`} actions={editButton('services', 'Edit services')}>
        {editing === 'services' ? (
          <ServicesForm
            initial={serviceIds}
            services={services}
            onSubmit={(ids) => save({ serviceIds: ids }, 'Services saved')}
            onCancel={() => setEditing(null)}
            submitting={updateOrder.isPending}
          />
        ) : serviceIds.length === 0 ? (
          <p className="text-muted-300">No services yet. Use the pencil to choose them.</p>
        ) : (
          serviceIds.map((serviceId) => {
            const service = serviceById.get(serviceId);
            return (
              <div key={serviceId} className="flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3">
                {service ? (
                  <Link to={`/services/${service.id}`} className="font-bold hover:text-accent-300">
                    {service.name}
                  </Link>
                ) : (
                  <span className="font-bold text-danger-300">Deleted service</span>
                )}
                <span className="text-accent-400">{service ? serviceCategoryLabel(service.category) : ''}</span>
              </div>
            );
          })
        )}
      </Section>

      {/* Notes, e.g. issues reported in the Laundry app's Inspection */}
      <NotesSection collection="work-orders" record={order} placeholder="e.g. Client asked for extra care with the silk items" />

      <RecordSection timestamp={order.timestamp} createdBy={order.createdBy} updatedBy={order.updatedBy} />
    </BasePage>
  );
}
