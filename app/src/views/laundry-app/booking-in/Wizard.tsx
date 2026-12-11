import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, PackageOpen } from 'lucide-react';
import { AppPage, TouchButton, TouchCounter } from '../../../components/apps/Touch';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { datesForStatus, workOrderNumber } from '../../../functions/work_order_functions';
import type { WorkOrder } from '../../../types/work_order_interface';
import { BagLabels, DueDateChooser, OrderDetails, ServicesChooser } from './Parts';
import { toast } from '../../../stores/toastStore';

// Laundry app → Booking In, steps 2 to 5 (Feature Phase 9, James 2026-12-04), for one Scheduled work order:
// 2. the services the client asked for (James, 2026-12-11; optional, Skip; the order's own already chosen);
// 3. how many bags and/or items arrived (at least one), then Confirm Booking;
// 4. the due date (optional: it's already filled in), then Mark as received.
// Nothing is saved until Mark as received, which saves everything at once (status Received, the date received, the
// counts, the services, the due date and who booked it in).
// 5. intake bag labels (James 2026-12-04): one per bag, from the Intake bag label's default design (Setup → Labels),
//    to print all or some, then Done goes back to the Booking In list for the next one. Skipped when no bags were
//    counted (items only).
export default function BookingInWizard() {
  const { staffId, orderId } = useParams<{ staffId: string; orderId: string }>();
  const navigate = useNavigate();
  const list = `/laundry-app/${staffId}/booking-in`;

  const { data: order, isLoading, error, refetch } = workOrderHooks.useOne(orderId);
  const { data: job } = clientJobHooks.useOne(order?.clientJobId);
  const { data: client } = clientHooks.useOne(order?.clientId);
  const { data: member } = staffHooks.useOneNamed(staffId);
  const updateOrder = workOrderHooks.useUpdate();

  const [step, setStep] = useState<'services' | 'count' | 'due' | 'labels'>('services');
  // The order as saved by Mark as received (the bag labels are printed from it)
  const [received, setReceived] = useState<WorkOrder | null>(null);
  // Filled from the order once it has loaded (null = not changed yet)
  const [bags, setBags] = useState<number | null>(null);
  const [items, setItems] = useState<number | null>(null);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [serviceIds, setServiceIds] = useState<string[] | null>(null); // null = the order's own, not changed yet

  const page = (children: ReactNode, back: string | (() => void) = list) => (
    <AppPage
      title="Booking In"
      icon={PackageOpen}
      subtitle={
        <p className="truncate text-xs font-medium text-accent-300">
          {step === 'services' ? 'Step 2 of 5 · Services' : step === 'count' ? 'Step 3 of 5 · Count' : step === 'due' ? 'Step 4 of 5 · Due date' : 'Step 5 of 5 · Bag labels'}
        </p>
      }
      back={back}
    >
      {children}
    </AppPage>
  );

  // Step 5: received; print the bag labels (before the checks below: the order isn't Scheduled any more)
  if (step === 'labels' && received) {
    return page(<BagLabels order={received} job={job} clientName={client?.name} onDone={() => navigate(list)} />, list);
  }

  if (isLoading) return page(<LoadingState />);
  if (error || !order) return page(<ErrorState message={error?.message ?? 'Work order not found.'} onRetry={() => refetch()} />);
  if (order.status !== 'scheduled') {
    return page(
      <EmptyState icon={PackageOpen} title={`${workOrderNumber(order)} has already been booked in`} message="Choose another work order from the list." />,
    );
  }

  const bagCount = bags ?? order.bagsCount ?? 0;
  const itemCount = items ?? order.itemsCount ?? 0;
  const due = dueDate ?? order.dueDate;
  const services = serviceIds ?? order.serviceIds ?? [];
  const canConfirm = bagCount > 0 || itemCount > 0;

  const markReceived = async () => {
    try {
      await updateOrder.mutateAsync({
        id: order.id,
        changes: {
          status: 'received',
          ...datesForStatus(order, 'received'),
          bagsCount: bagCount || null,
          itemsCount: itemCount || null,
          dueDate: due,
          serviceIds: services,
          receivedBy: member ? { staffId: member.id, name: member.name } : null,
        },
      });
    } catch {
      return; // The error message is shown automatically; stay on this step
    }
    toast.success(`${workOrderNumber(order)} received`);
    if (!bagCount) {
      navigate(list); // No bags: no labels to print
      return;
    }
    setReceived({ ...order, status: 'received', bagsCount: bagCount, itemsCount: itemCount || null, dueDate: due, serviceIds: services });
    setStep('labels');
  };

  const details = <OrderDetails order={order} job={job} clientName={client?.name} />;

  if (step === 'services') {
    return page(
      <>
        {details}
        <ServicesChooser selected={services} onChange={setServiceIds} onNext={() => setStep('count')} />
      </>,
    );
  }

  if (step === 'count') {
    return page(
      <>
        {details}
        <p className="text-lg font-medium text-white">How much has arrived? Fill in bags, items or both.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TouchCounter label="Bags" value={bagCount} onChange={setBags} />
          <TouchCounter label="Items" value={itemCount} onChange={setItems} />
        </div>
        <TouchButton icon={Check} wide disabled={!canConfirm} onClick={() => setStep('due')}>
          Confirm Booking
        </TouchButton>
        {!canConfirm && <p className="text-center text-sm text-accent-300">Add at least one bag or item to continue.</p>}
      </>,
      () => setStep('services'),
    );
  }

  return page(
    <>
      {details}
      <DueDateChooser value={due} job={job} onChange={setDueDate} optional />
      <TouchButton icon={Check} wide disabled={updateOrder.isPending} onClick={markReceived}>
        {updateOrder.isPending ? 'Saving…' : 'Mark as received'}
      </TouchButton>
    </>,
    () => setStep('count'),
  );
}
