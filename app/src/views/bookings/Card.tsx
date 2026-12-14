import { Building2, CalendarDays, Mail, MapPin, Phone, Truck } from 'lucide-react';
import type { Booking } from '../../types/booking_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { BOOKING_STATUS_TONES, bookingArrivalLabel, bookingReturnLabel, bookingStatusLabel, bookingWhen, needsAddress } from '../../functions/booking_functions';
import { formatAddress } from '../../functions/shared_functions';

interface CardProps {
  booking: Booking;
  clientName?: string;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ booking, clientName, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={booking.name}
      subtitle={bookingWhen(booking)}
      avatar={<Avatar name={booking.name} />}
      badge={<Badge tone={BOOKING_STATUS_TONES[booking.status]}>{bookingStatusLabel(booking.status)}</Badge>}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        {clientName && <DetailRow icon={Building2}>{clientName}</DetailRow>}
        <DetailRow icon={Truck}>{`${bookingArrivalLabel(booking.arrival)} · ${bookingReturnLabel(booking.handBack)}`}</DetailRow>
        <DetailRow icon={Phone}>{booking.phone || 'No phone number'}</DetailRow>
        <DetailRow icon={Mail}>{booking.email || 'No email'}</DetailRow>
        {needsAddress(booking) && <DetailRow icon={MapPin}>{formatAddress(booking.address)}</DetailRow>}
      </CardSection>
      <CardActions>
        {booking.clientId && clientName && <CardAction icon={Building2} label={`Open ${clientName}`} to={`/clients/${booking.clientId}`} />}
        <CardAction icon={CalendarDays} label={`Open ${booking.name}’s booking`} primary to={`/bookings/${booking.id}`} />
      </CardActions>
    </BaseCard>
  );
}
