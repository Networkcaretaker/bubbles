import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarDays, Check, CircleCheck, Mail, MapPin, Phone, RotateCcw, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { CardAction, CardActions, DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { WhatsApp } from '../../components/ui/IconSets';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import { bookingHooks } from '../../hooks/bookingHooks';
import { clientHooks } from '../../hooks/clientHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import {
  BOOKING_STATUS_TONES,
  bookingArrivalLabel,
  bookingReturnLabel,
  bookingSourceLabel,
  bookingStatusLabel,
  bookingWhen,
  isOpenBooking,
  needsAddress,
} from '../../functions/booking_functions';
import { whatsappNumber } from '../../functions/client_functions';
import { formatAddress, plural } from '../../functions/shared_functions';
import type { Booking } from '../../types/booking_interface';
import { confirmDialog } from '../../stores/confirmStore';
import { toast } from '../../stores/toastStore';
import Form from './Form';

// One booking: who, its status (New → Confirmed → Completed, or Cancelled), its details and our notes
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: booking, isLoading, error, refetch } = bookingHooks.useOne(id);
  const { data: clients = [] } = clientHooks.useList();
  const updateBooking = bookingHooks.useUpdate();
  const removeBooking = bookingHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<'details'>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to bookings" onClick={() => navigate('/bookings')} />;

  if (isLoading || error || !booking) {
    return (
      <BasePage title="Booking" icon={CalendarDays} actions={backButton}>
        {isLoading ? <LoadingState /> : <ErrorState message={error?.message ?? 'Booking not found.'} onRetry={() => refetch()} />}
      </BasePage>
    );
  }

  const client = clients.find((entry) => entry.id === booking.clientId);
  const whatsapp = whatsappNumber(booking.phone);

  const save = async (changes: Partial<Omit<Booking, 'id' | 'timestamp' | 'createdBy' | 'updatedBy'>>, message: string) => {
    try {
      await updateBooking.mutateAsync({ id: booking.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleCancel = async () => {
    const confirmed = await confirmDialog({
      title: `Cancel ${booking.name}’s booking?`,
      message: 'It stays in the list as Cancelled. They aren’t told automatically.',
      confirmLabel: 'Yes, cancel it',
      danger: true,
    });
    if (confirmed) await save({ status: 'cancelled' }, 'Booking cancelled');
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({ title: `Delete ${booking.name}’s booking?`, message: 'This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeBooking.mutateAsync(booking.id);
    } catch {
      return;
    }
    toast.success('Booking deleted');
    navigate('/bookings');
  };

  return (
    <BasePage
      title={booking.name}
      icon={CalendarDays}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete booking" onClick={handleDelete} disabled={removeBooking.isPending} />
          {backButton}
        </>
      }
    >
      {/* Who, when, and the next step */}
      <Panel>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Avatar name={booking.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold text-white">{booking.name}</p>
              <p className="truncate text-xs font-medium text-accent-300">{bookingWhen(booking)}</p>
            </div>
            <Badge tone={BOOKING_STATUS_TONES[booking.status]}>{bookingStatusLabel(booking.status)}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {booking.status === 'new' && (
              <Button icon={Check} onClick={() => save({ status: 'confirmed' }, 'Booking confirmed')} loading={updateBooking.isPending}>
                Confirm booking
              </Button>
            )}
            {booking.status === 'confirmed' && (
              <Button icon={CircleCheck} onClick={() => save({ status: 'completed' }, 'Booking completed')} loading={updateBooking.isPending}>
                Mark as completed
              </Button>
            )}
            {isOpenBooking(booking) ? (
              <Button variant="secondary" icon={X} onClick={handleCancel} disabled={updateBooking.isPending}>
                Cancel booking
              </Button>
            ) : (
              <Button variant="secondary" icon={RotateCcw} onClick={() => save({ status: 'new' }, 'Booking reopened')} loading={updateBooking.isPending}>
                Reopen
              </Button>
            )}
          </div>
          {(booking.phone || booking.email) && (
            <CardActions>
              {booking.phone && <CardAction icon={Phone} label={`Call ${booking.name}`} href={`tel:${booking.phone}`} />}
              {booking.email && <CardAction icon={Mail} label={`Email ${booking.name}`} href={`mailto:${booking.email}`} />}
              {whatsapp && <CardAction icon={WhatsApp} label={`WhatsApp ${booking.name}`} href={`https://wa.me/${whatsapp}`} />}
            </CardActions>
          )}
        </div>
      </Panel>

      <Section title="Details" actions={editButton('details', 'Edit booking')}>
        {editing === 'details' ? (
          <Form initial={booking} clients={clients} onSubmit={(values) => save(values, 'Booking saved')} onCancel={() => setEditing(null)} submitting={updateBooking.isPending} />
        ) : (
          <>
            <DetailRow icon={Building2}>
              {client ? (
                <Link to={`/clients/${client.id}`} className="font-bold hover:text-accent-300">
                  {client.name}
                </Link>
              ) : (
                'Not linked to a client'
              )}
            </DetailRow>
            <DetailRow icon={CalendarDays}>{bookingWhen(booking)}</DetailRow>
            <DetailRow icon={Truck}>{`${bookingArrivalLabel(booking.arrival)} · ${bookingReturnLabel(booking.handBack)}`}</DetailRow>
            {needsAddress(booking) && <DetailRow icon={MapPin}>{formatAddress(booking.address)}</DetailRow>}
            <DetailRow icon={ShoppingBag}>{booking.bagsCount ? `About ${plural(booking.bagsCount, 'bag')}` : 'Bags not known'}</DetailRow>
            <DetailRow icon={Phone}>{booking.phone || 'No phone number'}</DetailRow>
            <DetailRow icon={Mail}>{booking.email || 'No email'}</DetailRow>
            {booking.details && <p className="whitespace-pre-wrap break-words pt-1 text-white">{booking.details}</p>}
            <p className="text-xs text-muted-300">Made in: {bookingSourceLabel(booking.source)}</p>
          </>
        )}
      </Section>

      <NotesSection collection="bookings" record={booking} placeholder="e.g. Called to confirm the time" />

      <RecordSection timestamp={booking.timestamp} createdBy={booking.createdBy} updatedBy={booking.updatedBy} />
    </BasePage>
  );
}
