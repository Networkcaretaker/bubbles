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

// A default price for a service, e.g. €7.50 per kg. null = not set yet (flagged in price previews); 0 = €0
// (Phase 8c, 2026-11-20; before, 0 was also used for "not set").
export interface ServicePrice {
  unit: PricingUnit;
  price: number | null;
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
  // How many days that vendor usually takes for this service (James, 2026-12-07). Fills in the expected back day when
  // it's sent; the vendor's own usual turnaround is used when not set.
  vendorTurnaroundDays?: number | null;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}

// Older name, still used by the Jobs section until it's rebuilt
export type DefaultServices = Service;
