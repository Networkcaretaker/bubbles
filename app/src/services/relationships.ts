import type { UsageCheck } from './firebase/usage';

// What uses each kind of record. A record can't be deleted while anything listed here points at it.
// Add a line here whenever a new collection links to an existing one.
export const USED_BY: Record<string, UsageCheck[]> = {
  clients: [
    { collection: 'work-orders', field: 'clientId', label: 'work order' },
  ],
  'client-jobs': [
    { collection: 'work-orders', field: 'clientJobId', label: 'work order' },
  ],
  services: [
    { collection: 'items', field: 'serviceIds', contains: true, label: 'item price', labelPlural: 'item prices' },
    { collection: 'items', field: 'defaultServiceIds', contains: true, label: 'item default process', labelPlural: 'item default processes' },
    { collection: 'work-orders', field: 'serviceIds', contains: true, label: 'work order' },
    { collection: 'batches', field: 'serviceIds', contains: true, label: 'batch', labelPlural: 'batches' },
  ],
  items: [
    { collection: 'batches', field: 'itemIds', contains: true, label: 'batch', labelPlural: 'batches' },
  ],
  'work-orders': [
    { collection: 'batches', field: 'workOrderId', label: 'batch', labelPlural: 'batches' },
  ],
  batches: [
    { collection: 'batches', field: 'parentBatchId', label: 'sub-batch', labelPlural: 'sub-batches' },
  ],
  'wash-programs': [
    { collection: 'client-jobs', field: 'washProgramIds', contains: true, label: 'client job' },
  ],
  vendors: [
    { collection: 'services', field: 'defaultVendorId', label: 'service' },
  ],
  products: [
    { collection: 'wash-programs', field: 'productIds', contains: true, label: 'wash program' },
  ],
};

// Not listed because deleting them is fine:
// - contacts: nothing points at a contact
// - equipment: nothing points at it yet (process steps will, Phase 5; then wash programs and products too)
// - vendors: outsourcing records will also point at them (Phase 7); add that check here then.
//   Deleting a vendor unlinks its contacts (like clients), so contacts don't block it.
// Deleting a client also unlinks its contacts and deletes its client jobs (if no work orders use them).
