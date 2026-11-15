import type { CreatedBy, PricingUnit, Timestamp } from './shared_interface';

export type { PricingUnit };

export type ServiceCategory =
  | 'cleaning-service'
  | 'machine-service'
  | 'specialist-cleaning'
  | 'ironing-and-pressing'
  | 'specialist-treatment'
  | 'alteration-and-repair'
  | 'logistics-and-storage'
  | 'other-services';

export type ServiceStatus = 'active' | 'inactive';

// Who does the work. Not set on services added before 2026-11-15, which counts as in-house.
export type ServiceProvider = 'in-house' | 'outsourced';

// A default price for a service, e.g. €7.50 per kg. Always a number.
export interface ServicePrice {
  unit: PricingUnit;
  price: number;
}

// Something the laundry offers, e.g. "Wash & Dry" or "Hand Ironing". Stored in 'services'.
export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  status: ServiceStatus;
  description?: string;
  prices: ServicePrice[];
  provider?: ServiceProvider;
  defaultVendorId?: string | null; // Only for outsourced services; the vendor normally used
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
}

// Older name, still used by the Jobs section until it's rebuilt
export type DefaultServices = Service;
