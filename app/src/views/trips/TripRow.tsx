import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CheckCircle2, Euro, MapPin, Package, Phone, Receipt, RotateCcw, StickyNote } from 'lucide-react';
import type { Trip, TripPaymentMethod } from '../../types/trip_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import type { Client } from '../../types/client_interface';
import { DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Choice, Field, FieldRow, FormActions, Input } from '../../components/ui/Form';
import { toPrice } from '../../functions/catalog_functions';
import { formatAddress, formatDate, plural } from '../../functions/shared_functions';
import { TRIP_PAYMENT_METHOD_OPTIONS, formatTripPayment, formatTripWhen, notReadyForDelivery, tripKindLabel } from '../../functions/trip_functions';
import { workOrderNumber, workOrderStatusLabel } from '../../functions/work_order_functions';
import { tripHooks } from '../../hooks/deliveryHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

interface TripRowProps {
  trip: Trip;
  order: WorkOrder | undefined;
  client: Client | undefined;
  name: string; // "Villa Sol (Smith)"
  packages: number | null; // Packages packed for the work order (null = none packed yet)
  showDay?: boolean; // For overdue trips, which are on another day
}

// One stop on the Trips list: where, when, what to take, and "Mark done" (with any payment taken)
export function TripRow({ trip, order, client, name, packages, showDay }: TripRowProps) {
  const markDone = tripHooks.useMarkDone();
  const reopen = tripHooks.useReopen();
  const [marking, setMarking] = useState(false);
  const done = trip.status === 'done';
  const notReady = notReadyForDelivery(trip, order);

  const handleReopen = async () => {
    const confirmed = await confirmDialog({
      title: `Undo ${tripKindLabel(trip.kind).toLowerCase()} done?`,
      message: `It goes back to planned and its payment note is cleared. The work order stays ${order ? workOrderStatusLabel(order.status) : 'as it is'}: move it back by hand if needed.`,
      confirmLabel: 'Undo',
    });
    if (!confirmed) return;
    try {
      await reopen.mutateAsync(trip.id);
    } catch {
      return;
    }
    toast.success('Back to planned');
  };

  return (
    <div className={`space-y-1 border-l-2 pl-3 ${done ? 'border-success-400 opacity-80' : notReady ? 'border-warning-400' : 'border-accent-400'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={trip.kind === 'collection' ? 'purple' : 'brand'}>{tripKindLabel(trip.kind)}</Badge>
        <Link to={`/work-orders/${trip.workOrderId}`} className="min-w-0 flex-1 truncate font-bold hover:text-accent-300">
          {name}
          {order && <span className="font-normal text-muted-300"> · {workOrderNumber(order)}</span>}
        </Link>
        {done && <Badge tone="success">Done</Badge>}
      </div>
      <DetailRow icon={CalendarClock}>{showDay || trip.timing === 'when-ready' || !trip.date ? formatTripWhen(trip) : timeOnly(trip)}</DetailRow>
      <DetailRow icon={MapPin}>{formatAddress(trip.address)}</DetailRow>
      {trip.instructions && <DetailRow icon={StickyNote}>{trip.instructions}</DetailRow>}
      {client?.phone && (
        <DetailRow icon={Phone}>
          <a href={`tel:${client.phone}`} className="hover:text-accent-300">
            {client.phone}
          </a>
        </DetailRow>
      )}
      {trip.kind === 'delivery' && <DetailRow icon={Package}>{packages ? plural(packages, 'package') : 'No packages packed yet'}</DetailRow>}
      {trip.kind === 'delivery' && !done && order && !order.invoiceId && (
        <p className="flex items-center gap-1 text-xs text-warning-300">
          <AlertTriangle className="h-3 w-3 shrink-0" /> Not invoiced yet: every delivery takes its invoice
        </p>
      )}
      {order?.invoiceCode && trip.kind === 'delivery' && <DetailRow icon={Receipt}>Invoice {order.invoiceCode}</DetailRow>}
      {notReady && order && (
        <p className="flex items-center gap-1 text-xs text-warning-300">
          <AlertTriangle className="h-3 w-3 shrink-0" /> Not ready yet: the work order is {workOrderStatusLabel(order.status)}
        </p>
      )}

      {done ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-300">
          <CheckCircle2 className="h-3 w-3 text-success-300" />
          <span>
            Done{trip.doneBy ? ` by ${trip.doneBy.name}` : ''}
            {trip.doneAt ? `, ${formatDate(trip.doneAt)}` : ''}
          </span>
          {trip.payment && (
            <span className="flex items-center gap-1 text-accent-200">
              <Euro className="h-3 w-3" /> {formatTripPayment(trip.payment)}
              <span className={trip.payment.paymentId ? 'text-success-300' : 'text-warning-300'}>{trip.payment.paymentId ? '· recorded' : '· to record (Billing → Payments)'}</span>
            </span>
          )}
          <button type="button" onClick={handleReopen} disabled={reopen.isPending} className="flex items-center gap-1 underline hover:text-white">
            <RotateCcw className="h-3 w-3" /> Undo
          </button>
        </div>
      ) : marking ? (
        <MarkDoneForm
          trip={trip}
          submitting={markDone.isPending}
          onCancel={() => setMarking(false)}
          onSubmit={async (payment) => {
            try {
              await markDone.mutateAsync({ id: trip.id, payment });
            } catch {
              return;
            }
            toast.success(`${tripKindLabel(trip.kind)} done${trip.kind === 'delivery' ? ': the work order is Delivered' : order?.status === 'scheduled' ? ': the work order is Received' : ''}`);
            setMarking(false);
          }}
        />
      ) : (
        <Button variant="secondary" icon={CheckCircle2} onClick={() => setMarking(true)}>
          Mark {trip.kind === 'collection' ? 'collected' : 'delivered'}
        </Button>
      )}
    </div>
  );
}

// "10:00–12:00", "from 10:00", "by 12:00"
const timeOnly = (trip: Pick<Trip, 'timeFrom' | 'timeTo'>) =>
  trip.timeFrom && trip.timeTo ? `${trip.timeFrom}–${trip.timeTo}` : trip.timeFrom ? `From ${trip.timeFrom}` : trip.timeTo ? `By ${trip.timeTo}` : 'Any time';

type PaymentChoice = 'none' | TripPaymentMethod;

const PAYMENT_CHOICES: { value: PaymentChoice; label: string }[] = [{ value: 'none', label: 'No payment' }, ...TRIP_PAYMENT_METHOD_OPTIONS];

interface MarkDoneFormProps {
  trip: Trip;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (payment: { method: TripPaymentMethod; amount: number; note: string } | null) => Promise<void>;
}

// Confirms the trip, with a note of any payment taken (cash or card)
function MarkDoneForm({ trip, submitting, onCancel, onSubmit }: MarkDoneFormProps) {
  const [method, setMethod] = useState<PaymentChoice>('none');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (method === 'none') return onSubmit(null);
    const value = toPrice(amount);
    if (!value) return setError('Enter the amount taken, e.g. 45');
    setError(undefined);
    await onSubmit({ method, amount: value, note: note.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-lg border border-accent-500/50 p-2">
      <Choice label={`Payment taken on this ${tripKindLabel(trip.kind).toLowerCase()}`} options={PAYMENT_CHOICES} value={method} onChange={setMethod} />
      {method !== 'none' && (
        <FieldRow>
          <Field label="Amount (€)" required error={error}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={Boolean(error)} autoFocus />
          </Field>
          <Field label="Note" hint="Optional, e.g. paid for both orders">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </FieldRow>
      )}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={trip.kind === 'collection' ? 'Collected' : 'Delivered'} />
    </form>
  );
}
