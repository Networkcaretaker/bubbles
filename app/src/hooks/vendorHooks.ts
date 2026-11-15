import { createCrudHooks } from './createCrudHooks';
import { vendorService } from '../services/vendor_service';

export const vendorHooks = createCrudHooks('vendors', vendorService);
