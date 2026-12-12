import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, Check, FilePlus, PackageCheck, Store, Truck } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { quoteHooks } from '../../../hooks/quoteHooks';
import { expectedFromQuote, quoteNumber, startableQuotes } from '../../../functions/quote_functions';
import { TimingWarnings } from '../../work-orders/TimingWarnings';
import {
  dueDateFor,
  fromDayString,
  logisticsFrom,
  previousOrderLabel,
  workOrderName,
  workOrderNumber,
  workOrderReference,
} from '../../../functions/work_order_functions';
import type { Arrival, Return } from '../../../functions/work_order_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import { formatDay, plural } from '../../../functions/shared_functions';
import { toast } from '../../../stores/toastStore';
import { BagLabels, DetailLine, DueDateChooser, JobHeader, ServicesChooser } from './Parts';

// Booking In → New Order, steps 4–7 (Feature Phase 9, James 2026-12-04), for the client and job chosen in steps 1–2:
// 4. how it arrives: Drop-off now, Scheduled drop-off or Arrange pickup; for the last two, which day (arrivalDate;
//    a pickup's collection trip gets that date);
// 5. the due date (required), then Client collects or We deliver;
// 6. only for Drop-off now: the services the client asked for (James, 2026-12-11; optional, Skip), then bags and/or
//    items (at least one), Mark as received (a Scheduled order chooses its services when it's booked in);
// 7. check and Create Work Order;
// 8. only for Drop-off now with bags counted: print the intake bag labels (James 2026-12-04; after creating, as the
//    labels carry the WO number), then Done.
// Nothing is saved until Create Work Order. Drop-off now creates it Received (with who received it); the others create
// it Scheduled, to be booked in when it arrives. Arrange pickup and We deliver add the trips, as in the admin form.
// Then back to the Booking In list.
// ?arrival=drop-off (a walk-in just added, WalkIn.tsx) starts at step 5 with Drop-off now chosen.
// ?copy={workOrderId} (Clone, CloneList.tsx): after creating, the batches are copied from that order (same batches,
// last time's counts as the expected items), as in the admin form. If the copy fails the order still exists and the
// copy can be tried again from its admin page.
// ?quote={quoteId} (From a quote, QuoteList.tsx; James 2026-12-11): the order is created from that quote, as in the
// admin form: its expected items are copied and a one-off quote is linked to the order (checked again on create).
// 'when' (shown as part of step 4): the day a pickup or scheduled drop-off arrives
type Step = 4 | 'when' | 5 | 'services' | 6 | 7 | 8;

const ARRIVALS: {
  value: Arrival;
  title: string;
  subtitle: string;
  icon: typeof Store;
}[] = [
  {
    value: 'drop-off',
    title: 'Drop-off now',
    subtitle: 'The client is here with it',
    icon: PackageCheck,
  },
  {
    value: 'scheduled-drop-off',
    title: 'Scheduled drop-off',
    subtitle: 'The client will bring it',
    icon: CalendarClock,
  },
  {
    value: 'pickup',
    title: 'Arrange pickup',
    subtitle: 'We collect it',
    icon: Truck,
  },
];

const RETURNS: {
  value: Return;
  title: string;
  subtitle: string;
  icon: typeof Store;
}[] = [
  {
    value: 'collect',
    title: 'Client collects',
    subtitle: 'They pick it up here',
    icon: Store,
  },
  {
    value: 'deliver',
    title: 'We deliver',
    subtitle: 'We take it back',
    icon: Truck,
  },
];

export default function NewOrderWizard() {
  const { staffId, clientId, jobId } = useParams<{
    staffId: string;
    clientId: string;
    jobId: string;
  }>();
  const navigate = useNavigate();
  const bookingIn = `/laundry-app/${staffId}/booking-in`;

  const { data: client } = clientHooks.useOne(clientId);
  const { data: job, isLoading, error, refetch } = clientJobHooks.useOne(jobId);
  const { data: member } = staffHooks.useOneNamed(staffId);
  const createOrder = workOrderHooks.useCreate();
  const { data: allServices = [] } = serviceHooks.useList();
  const queryClient = useQueryClient();

  const [searchParams] = useSearchParams();
  const walkIn = searchParams.get('arrival') === 'drop-off';
  const copyId = searchParams.get('copy') ?? undefined;
  const { data: source } = workOrderHooks.useOne(copyId);
  const { data: sourceBatches = [] } = batchHooks.useForWorkOrder(copyId);
  const copyFrom = batchHooks.useCopyFrom();
  const copyBatches = sourceBatches.filter((batch) => !batch.parentBatchId).length;
  const quoteId = searchParams.get('quote') ?? undefined;
  const { data: clientQuotes } = quoteHooks.useForClient(quoteId ? clientId : undefined);
  const quote = quoteId && clientId && jobId ? startableQuotes(clientQuotes ?? [], clientId, jobId).find((q) => q.id === quoteId) : undefined;
  const [step, setStep] = useState<Step>(walkIn ? 5 : 4);
  const [arrival, setArrival] = useState<Arrival | null>(walkIn ? 'drop-off' : null);
  const [arrivalDate, setArrivalDate] = useState<string | null>(null); // Pickup or scheduled drop-off day
  const [dueDate, setDueDate] = useState<string | null>(null); // null = the job's usual turnaround from arrival
  const [handBack, setHandBack] = useState<Return | null>(null);
  const [bags, setBags] = useState(0);
  const [items, setItems] = useState(0);
  const [serviceIds, setServiceIds] = useState<string[]>([]); // The services asked for (Drop-off now)
  const [receivedOrder, setReceivedOrder] = useState<WorkOrder | null>(null); // Created and received: its bag labels (step 8)

  // The usual turnaround counts from the day it arrives
  const due = dueDate ?? dueDateFor(job, arrivalDate && arrival !== 'drop-off' ? fromDayString(arrivalDate) : new Date());
  const droppedOff = arrival === 'drop-off';

  const page = (children: ReactNode, back: string | (() => void), label: string) => (
    <AppPage
      title={copyId ? 'Clone Order' : quoteId ? 'Order from quote' : 'New Order'}
      icon={FilePlus}
      subtitle={
        <p className="truncate text-xs font-medium text-accent-300">
          Step {step === 'when' ? 4 : step === 'services' ? 6 : step} · {label}
          {source ? ` · copy of ${workOrderNumber(source)}` : ''}
          {quote ? ` · from ${quoteNumber(quote)}` : ''}
        </p>
      }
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
        arrivalDate: droppedOff ? null : arrivalDate,
        dateReceived: droppedOff ? new Date().toISOString() : null,
        dateReady: null,
        dateHandedOver: null,
        bagsCount: droppedOff ? bags || null : null,
        itemsCount: droppedOff ? items || null : null,
        receivedBy: droppedOff && member ? { staffId: member.id, name: member.name } : null,
        serviceIds: droppedOff ? serviceIds : [],
        ...(quote ? { quoteId: quote.id } : {}),
      });
    } catch {
      return; // The error message is shown automatically; stay on this step
    }
    toast.success(`Work order ${workOrderNumber(created)} created${quote ? ` from ${quoteNumber(quote)}` : ''}${droppedOff ? ' and received' : ''}`);
    if (quote) queryClient.invalidateQueries({ queryKey: ['quotes'] }); // A one-off quote is now linked to it
    if (copyId && copyBatches > 0) {
      try {
        const copied = await copyFrom.mutateAsync({
          targetOrderId: created.id,
          sourceOrderId: copyId,
        });
        toast.success(`${copied.length} ${copied.length === 1 ? 'batch' : 'batches'} copied. Confirm or change the counts.`);
      } catch {
        // The error message is shown automatically; the order exists and the copy can be tried again from its page
      }
    }
    queryClient.invalidateQueries({ queryKey: ['logistics'] }); // A pickup's trip was added with it
    if (droppedOff && bags > 0) {
      setReceivedOrder(created);
      setStep(8);
    } else navigate(bookingIn);
  };

  // Step 8: created and received; print the bag labels
  if (step === 8 && receivedOrder) {
    return page(<BagLabels order={receivedOrder} job={job} clientName={client.name} onDone={() => navigate(bookingIn)} />, bookingIn, 'Bag labels');
  }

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
                setStep(option.value === 'drop-off' ? 5 : 'when');
              }}
            />
          ))}
        </TouchGrid>
      </>,
      copyId ? `${bookingIn}/new/${clientId}/${jobId}/clone` : quoteId ? `${bookingIn}/new/${clientId}/${jobId}/quote` : `${bookingIn}/new/${clientId}/${jobId}`,
      'How it arrives',
    );
  }

  // Pickup or scheduled drop-off: which day it arrives
  if (step === 'when') {
    return page(
      <>
        <p className="text-lg font-medium text-white">{arrival === 'pickup' ? 'Which day do we pick it up?' : 'Which day will they bring it?'}</p>
        <DueDateChooser value={arrivalDate ?? ''} onChange={setArrivalDate} label={arrival === 'pickup' ? 'Pickup day' : 'Drop-off day'} />
        <TouchButton icon={ArrowRight} wide disabled={!arrivalDate} onClick={() => setStep(5)}>
          Next
        </TouchButton>
      </>,
      () => setStep(4),
      'When it arrives',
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
            batches={sourceBatches.map((batch) => ({
              ...batch,
              status: 'sorting' as const,
            }))}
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
                setStep(droppedOff ? 'services' : 7);
              }}
            />
          ))}
        </TouchGrid>
      </>,
      () => setStep(droppedOff ? 4 : 'when'),
      'Due date and return',
    );
  }

  if (step === 'services') {
    return page(<ServicesChooser selected={serviceIds} onChange={setServiceIds} onNext={() => setStep(6)} />, () => setStep(5), 'Services');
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
      () => setStep('services'),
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
          <DetailLine label="Arrives">
            {arrivalTitle}
            {!droppedOff && arrivalDate ? ` · ${formatDay(arrivalDate)}` : ''}
          </DetailLine>
          <DetailLine label="Due">{formatDay(due)}</DetailLine>
          <DetailLine label="Goes back">{returnTitle}</DetailLine>
          {droppedOff && serviceIds.length > 0 && (
            <DetailLine label="Services">{serviceIds.map((id) => allServices.find((service) => service.id === id)?.name ?? 'Deleted service').join(', ')}</DetailLine>
          )}
          {droppedOff && (
            <DetailLine label="Received">
              {counts}
              {member ? ` · by ${member.name}` : ''}
            </DetailLine>
          )}
          {source && (
            <DetailLine label="Copies">
              {copyBatches
                ? `${copyBatches} ${copyBatches === 1 ? 'batch' : 'batches'} from ${previousOrderLabel(source)}`
                : `Nothing: ${workOrderNumber(source)} has no batches`}
            </DetailLine>
          )}
          {quoteId && (
            <DetailLine label="Quote">
              {quote
                ? [
                    `${quoteNumber(quote)} · ${quote.name}`,
                    quote.oneOff ? 'one-off, linked to this order' : `prices all ${quote.clientJobId ? 'this job’s' : 'the client’s'} orders`,
                    expectedFromQuote(quote).length ? plural(expectedFromQuote(quote).length, 'expected item') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : clientQuotes
                  ? 'This quote can no longer start an order (go back and choose another)'
                  : 'Loading…'}
            </DetailLine>
          )}
          <DetailLine label="Status">{droppedOff ? 'Received' : 'Scheduled (book it in when it arrives)'}</DetailLine>
        </dl>
      </div>
      <TouchButton icon={Check} wide disabled={createOrder.isPending || copyFrom.isPending || Boolean(quoteId && !quote)} onClick={create}>
        {createOrder.isPending || copyFrom.isPending ? 'Creating…' : 'Create Work Order'}
      </TouchButton>
    </>,
    () => setStep(droppedOff ? 6 : 5),
    'Confirm',
  );
}
