import { createCrudHooks } from './createCrudHooks';
import { bookingService } from '../services/booking_service';

export const bookingHooks = createCrudHooks('bookings', bookingService);
