import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarClock, Check, FilePlus, PackageCheck, Store, Truck } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { TimingWarnings } from '../../work-orders/TimingWarnings';
import { dueDateFor, logisticsFrom, previousOrderLabel, workOrderName, workOrderNumber, workOrderReference } from '../../../functions/work_order_functions';
import type { Arrival, Return } from '../../../functions/work_order_functions';
import { formatDay, plural } from '../../../functions/shared_functions';
import { toast } from '../../../stores/toastStore';
import { DetailLine, DueDateChooser, JobHeader } from './Parts';

// Booking In → New Order, steps 4–7 (Feature Phase 9, James 2026-12-04), for the client and job chosen in steps 1–2:
// 4. how it arrives: Drop-off now, Scheduled drop-off or Arrange pickup;
// 5. the due date (required), then Client collects or We deliver;
// 6. only for Drop-off now: bags and/or items (at least one), Mark as received;
// 7. check and Create Work Order.
// Nothing is saved until Create Work Order. Drop-off now creates it Received (with who received it); the others create
// it Scheduled, to be booked in when it arrives. Arrange pickup and We deliver add the trips, as in the admin form.
// Then back to the Booking In list.
// ?arrival=drop-off (a walk-in just added, WalkIn.tsx) starts at step 5 with Drop-off now chosen.
// ?copy={workOrderId} (Clone, CloneList.tsx): after creating, the batches are copied from that order (same batches,
// last time's counts as the expected items), as in the admin form. If the copy fails the order still exists and the
// copy can be tried again from its admin page.
type Step = 4 | 5 | 6 | 7;

const ARRIVALS: { value: Arrival; title: string; subtitle: string; icon: typeof Store }[] = [
  { value: 'drop-off', title: 'Drop-off now', subtitle: 'The client is here with it', icon: PackageCheck },
  { value: 'scheduled-drop-off', title: 'Scheduled drop-off', subtitle: 'The client will bring it', icon: CalendarClock },
  { value: 'pickup', title: 'Arrange pickup', subtitle: 'We collect it', icon: Truck },
];

const RETURNS: { value: Return; title: string; subtitle: string; icon: typeof Store }[] = [
  { value: 'collect', title: 'Client collects', subtitle: 'They pick it up here', icon: Store },
  { value: 'deliver', title: 'We deliver', subtitle: 'We take it back', icon: Truck },
];

export default function NewOrderWizard() {
  const { staffId, clientId, jobId } = useParams<{ staffId: string; clientId: string; jobId: string }>();
  const navigate = useNavigate();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;

  const { data: client } = clientHooks.useOne(clientId);
  const { data: job, isLoading, error, refetch } = clientJobHooks.useOne(jobId);
  const { data: member } = staffHooks.useOneNamed(staffId);
  const createOrder = workOrderHooks.useCreate();

  const [searchParams] = useSearchParams();
  const walkIn = searchParams.get('arrival') === 'drop-off';
  const copyId = searchParams.get('copy') ?? undefined;
  const { data: source } = workOrderHooks.useOne(copyId);
  const { data: sourceBatches = [] } = batchHooks.useForWorkOrder(copyId);
  const copyFrom = batchHooks.useCopyFrom();
  const copyBatches = sourceBatches.filter((batch) => !batch.parentBatchId).length;
  const [step, setStep] = useState<Step>(walkIn ? 5 : 4);
  const [arrival, setArrival] = useState<Arrival | null>(walkIn ? 'drop-off' : null);
  const [dueDate, setDueDate] = useState<string | null>(null); // null = the job's usual turnaround
  const [handBack, setHandBack] = useState<Return | null>(null);
  const [bags, setBags] = useState(0);
  const [items, setItems] = useState(0);

  const due = dueDate ?? dueDateFor(job);
  const droppedOff = arrival === 'drop-off';

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage
      title={copyId ? 'Clone Order' : 'New Order'}
      icon={FilePlus}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">Step {step} · {label}{source ? ` · copy of ${workOrderNumber(source)}` : ''}</p>}
      back={back}
    >
      {job && <JobHeader job={job} clientName={client?.name} />}
      {children}
    </AppPage>
  );

  if (isLoading) return page(<LoadingState />, `${bookingIn}/new/${clientId}/${jobId}`, 'Loading');
  if (error || !job || !client) {
    return page(<ErrorState message={error?.message ?? 'Client job not found.'} onRetry={() => refetch()} />, `${bookingIn}/new/${clientId}`, 'Not found');
  }

  const create = async () => {
    if (!arrival || !handBack) return;
    const name = workOrderName(job, client.name);
    let created;
    try {
      created = await createOrder.mutateAsync({
        reference: workOrderReference(name),
        clientId: client.id,
        clientJobId: job.id,
        status: droppedOff ? 'received' : 'scheduled',
        logistics: logisticsFrom(arrival, handBack),
        dueDate: due,
        dateReceived: droppedOff ? new Date().toISOString() : null,
        dateReady: null,
        dateHandedOver: null,
        bagsCount: droppedOff ? bags || null : null,
        itemsCount: droppedOff ? items || null : null,
        receivedBy: droppedOff && member ? { staffId: member.id, name: member.name } : null,
        serviceIds: [],
      });
    } catch {
      return; // The error message is shown automatically; stay on this step
    }
    toast.success(`Work order ${workOrderNumber(created)} created${droppedOff ? ' and received' : ''}`);
    if (copyId && copyBatches > 0) {
      try {
        const copied = await copyFrom.mutateAsync({ targetOrderId: created.id, sourceOrderId: copyId });
        toast.success(`${copied.length} ${copied.length === 1 ? 'batch' : 'batches'} copied. Confirm or change the counts.`);
      } catch {
        // The error message is shown automatically; the order exists and the copy can be tried again from its page
      }
    }
    navigate(bookingIn);
  };

  if (step === 4) {
    return page(
      <>
        <p className="text-lg font-medium text-white">How will the order arrive?</p>
        <TouchGrid>
          {ARRIVALS.map((option) => (
            <TouchCard
              key={option.value}
              title={option.title}
              subtitle={option.subtitle}
              icon={option.icon}
              badge={arrival === option.value ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
              onClick={() => {
                setArrival(option.value);
                setStep(5);
              }}
            />
          ))}
        </TouchGrid>
      </>,
      copyId ? `${bookingIn}/new/${clientId}/${jobId}/clone` : `${bookingIn}/new/${clientId}/${jobId}`,
      'How it arrives',
    );
  }

  if (step === 5) {
    return page(
      <>
        <DueDateChooser value={due} job={job} onChange={setDueDate} />
        {/* Cloning an order that had hang-dry or outsourced items: warn if the due day is too close */}
        {copyId && (
          <TimingWarnings
            order={{ dueDate: due, status: 'received' }}
            batches={sourceBatches.map((batch) => ({ ...batch, status: 'sorting' as const }))}
            title="Last time's items might not be ready in time"
          />
        )}
        <p className="text-lg font-medium text-white">How does it go back?</p>
        <TouchGrid>
          {RETURNS.map((option) => (
            <TouchCard
              key={option.value}
              title={option.title}
              subtitle={option.subtitle}
              icon={option.icon}
              badge={handBack === option.value ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
              onClick={() => {
                if (!due) return;
                setHandBack(option.value);
                setStep(droppedOff ? 6 : 7);
              }}
            />
          ))}
        </TouchGrid>
      </>,
      () => setStep(4),
      'Due date and return',
    );
  }

  if (step === 6) {
    const canReceive = bags > 0 || items > 0;
    return page(
      <>
        <p className="text-lg font-medium text-white">How much has arrived? Fill in bags, items or both.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TouchCounter label="Bags" value={bags} onChange={setBags} />
          <TouchCounter label="Items" value={items} onChange={setItems} />
        </div>
        <TouchButton icon={Check} wide disabled={!canReceive} onClick={() => setStep(7)}>
          Mark as received
        </TouchButton>
        {!canReceive && <p className="text-center text-sm text-accent-300">Add at least one bag or item to continue.</p>}
      </>,
      () => setStep(5),
      'Count',
    );
  }

  // Step 7: check everything, then create
  const arrivalTitle = ARRIVALS.find((option) => option.value === arrival)?.title ?? '';
  const returnTitle = RETURNS.find((option) => option.value === handBack)?.title ?? '';
  const counts = [bags && plural(bags, 'bag'), items && plural(items, 'item')].filter(Boolean).join(', ');
  return page(
    <>
      <div className="rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        <p className="mb-2 text-lg font-medium text-white">Check the new work order</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-base">
          <DetailLine label="Arrives">{arrivalTitle}</DetailLine>
          <DetailLine label="Due">{formatDay(due)}</DetailLine>
          <DetailLine label="Goes back">{returnTitle}</DetailLine>
          {droppedOff && <DetailLine label="Received">{counts}{member ? ` · by ${member.name}` : ''}</DetailLine>}
          {source && (
            <DetailLine label="Copies">
              {copyBatches ? `${copyBatches} ${copyBatches === 1 ? 'batch' : 'batches'} from ${previousOrderLabel(source)}` : `Nothing: ${workOrderNumber(source)} has no batches`}
            </DetailLine>
          )}
          <DetailLine label="Status">{droppedOff ? 'Received' : 'Scheduled (book it in when it arrives)'}</DetailLine>
        </dl>
      </div>
      <TouchButton icon={Check} wide disabled={createOrder.isPending || copyFrom.isPending} onClick={create}>
        {createOrder.isPending || copyFrom.isPending ? 'Creating…' : 'Create Work Order'}
      </TouchButton>
    </>,
    () => setStep(droppedOff ? 6 : 5),
    'Confirm',
  );
}
