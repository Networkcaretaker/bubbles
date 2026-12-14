import { createCrudService } from './firebase/crud';
import type { Booking } from '../types/booking_interface';
import { sortBookings } from '../functions/booking_functions';

const base = createCrudService<Booking>('bookings', { label: 'booking' });

export const bookingService = {
  ...base,

  // Open ones first, soonest first
  getAll: async () => sortBookings(await base.getAll()),
};
