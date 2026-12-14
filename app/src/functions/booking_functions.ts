import type { BadgeTone } from '../components/ui/Badge';
import type { Booking, BookingSource, BookingStatus, BookingTime } from '../types/booking_interface';
import { formatDay, labelFrom } from './shared_functions';
import type { Option } from './shared_functions';

export const BOOKING_STATUS_OPTIONS: Option<BookingStatus>[] = [
  { value: 'new', label: 'New' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];
export const BOOKING_STATUS_TONES: Record<BookingStatus, BadgeTone> = { new: 'warning', confirmed: 'accent', completed: 'success', cancelled: 'muted' };
export const bookingStatusLabel = (status?: BookingStatus) => labelFrom(BOOKING_STATUS_OPTIONS, status);

const BOOKING_SOURCE_OPTIONS: Option<BookingSource>[] = [
  { value: 'admin', label: 'Admin app' },
  { value: 'client-app', label: 'Client app' },
  { value: 'website', label: 'Website' },
];
export const bookingSourceLabel = (source?: BookingSource) => labelFrom(BOOKING_SOURCE_OPTIONS, source);

export const BOOKING_ARRIVAL_OPTIONS: Option<Booking['arrival']>[] = [
  { value: 'pickup', label: 'We pick it up' },
  { value: 'drop-off', label: 'They drop it off' },
];
export const BOOKING_RETURN_OPTIONS: Option<Booking['handBack']>[] = [
  { value: 'deliver', label: 'We deliver it' },
  { value: 'collect', label: 'They collect it' },
];
export const BOOKING_TIME_OPTIONS: Option<BookingTime>[] = [
  { value: 'any', label: 'Any time' },
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
];

export const bookingArrivalLabel = (arrival: Booking['arrival']) => labelFrom(BOOKING_ARRIVAL_OPTIONS, arrival);
export const bookingReturnLabel = (handBack: Booking['handBack']) => labelFrom(BOOKING_RETURN_OPTIONS, handBack);

// "20 Dec 2026 · Morning"
export const bookingWhen = (booking: Pick<Booking, 'date' | 'time'>) =>
  [formatDay(booking.date), booking.time !== 'any' && labelFrom(BOOKING_TIME_OPTIONS, booking.time)].filter(Boolean).join(' · ');

// We go to them, so we need an address
export const needsAddress = (booking: Pick<Booking, 'arrival' | 'handBack'>) => booking.arrival === 'pickup' || booking.handBack === 'deliver';

// Still to happen: New or Confirmed
export const isOpenBooking = (booking: Pick<Booking, 'status'>) => booking.status === 'new' || booking.status === 'confirmed';

// Open ones first, soonest first; then the completed and cancelled ones, latest first
export const sortBookings = (bookings: Booking[]) =>
  [...bookings].sort((a, b) => {
    const open = Number(isOpenBooking(b)) - Number(isOpenBooking(a));
    return open || (isOpenBooking(a) ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  });
