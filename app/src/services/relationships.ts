import type { UsageCheck } from './firebase/usage';

// What uses each kind of record. A record can't be deleted while anything listed here points at it.
// Add a line here whenever a new collection links to an existing one.
export const USED_BY: Record<string, UsageCheck[]> = {
  clients: [
    { collection: 'invoices', field: 'clientId', label: 'invoice' },
    { collection: 'payments', field: 'clientId', label: 'payment' },
    { collection: 'work-orders', field: 'clientId', label: 'work order' },
    { collection: 'quotes', field: 'clientId', label: 'quote' },
    { collection: 'bookings', field: 'clientId', label: 'booking' },
  ],
  'client-jobs': [
    { collection: 'work-orders', field: 'clientJobId', label: 'work order' },
    { collection: 'quotes', field: 'clientJobId', label: 'quote' },
  ],
  services: [
    { collection: 'items', field: 'serviceIds', contains: true, label: 'item' },
    { collection: 'work-orders', field: 'serviceIds', contains: true, label: 'work order' },
    { collection: 'batches', field: 'serviceIds', contains: true, label: 'batch', labelPlural: 'batches' },
    { collection: 'vendors', field: 'priceServiceIds', contains: true, label: 'vendor price' },
    { collection: 'outsourcing', field: 'serviceIds', contains: true, label: 'outsourcing record' },
    { collection: 'quotes', field: 'serviceIds', contains: true, label: 'quote' },
  ],
  items: [
    { collection: 'batches', field: 'itemIds', contains: true, label: 'batch', labelPlural: 'batches' },
    { collection: 'quotes', field: 'itemIds', contains: true, label: 'quote' },
    { collection: 'item-sets', field: 'itemIds', contains: true, label: 'item set' },
    { collection: 'batch-sets', field: 'itemIds', contains: true, label: 'batch set' },
  ],
  'work-orders': [
    { collection: 'invoices', field: 'workOrderId', label: 'invoice' },
    { collection: 'batches', field: 'workOrderId', label: 'batch', labelPlural: 'batches' },
    { collection: 'quotes', field: 'workOrderId', label: 'quote' },
  ],
  quotes: [
    { collection: 'work-orders', field: 'quoteIds', contains: true, label: 'work order charge' },
    { collection: 'work-orders', field: 'quoteId', label: 'work order started from it', labelPlural: 'work orders started from it' },
  ],
  batches: [
    { collection: 'batches', field: 'parentBatchId', label: 'sub-batch', labelPlural: 'sub-batches' },
    { collection: 'process-steps', field: 'batchIds', contains: true, label: 'process step' },
    { collection: 'packages', field: 'batchId', label: 'package line' },
    { collection: 'outsourcing', field: 'batchId', label: 'outsourcing record' },
  ],
  equipment: [
    { collection: 'machines', field: 'equipmentId', label: 'machine' },
  ],
  // A machine's history (James, 2026-12-12): its process steps, a batch queued for it, its service records
  machines: [
    { collection: 'process-steps', field: 'machineIds', contains: true, label: 'process step' },
    { collection: 'batches', field: 'queue.machineId', label: 'queued batch', labelPlural: 'queued batches' },
    { collection: 'machine-services', field: 'machineId', label: 'service record' },
  ],
  'delivery-zones': [
    { collection: 'client-jobs', field: 'deliveryZoneId', label: 'client job' },
    { collection: 'logistics', field: 'zoneId', label: 'trip' },
  ],
  'wash-programs': [
    { collection: 'client-jobs', field: 'washProgramIds', contains: true, label: 'client job' },
    { collection: 'process-steps', field: 'washProgramId', label: 'process step' },
  ],
  vendors: [
    { collection: 'services', field: 'defaultVendorId', label: 'service' },
    { collection: 'outsourcing', field: 'vendorId', label: 'outsourcing record' },
    { collection: 'machine-services', field: 'vendorId', label: 'machine service record' },
  ],
  suppliers: [
    { collection: 'supplier-prices', field: 'supplierId', label: 'price' },
    { collection: 'stock-deliveries', field: 'supplierId', label: 'delivery' },
    { collection: 'stock-orders', field: 'supplierId', label: 'shopping list' },
  ],
  'product-brands': [
    { collection: 'supplier-prices', field: 'brandId', label: 'supplier price' },
    { collection: 'stock-deliveries', field: 'brandIds', contains: true, label: 'delivery' },
    { collection: 'stock-counts', field: 'brandIds', contains: true, label: 'stock take' },
    { collection: 'stock-orders', field: 'brandIds', contains: true, label: 'shopping list' },
  ],
  products: [
    { collection: 'product-brands', field: 'productId', label: 'brand' },
    { collection: 'wash-programs', field: 'productIds', contains: true, label: 'wash recipe' },
    { collection: 'process-steps', field: 'productIds', contains: true, label: 'process step' },
  ],
  logos: [
    { collection: 'label-designs', field: 'logoId', label: 'label design' },
  ],
  'qr-codes': [
    { collection: 'label-designs', field: 'qrCodeId', label: 'label design' },
  ],
};

// Not listed because deleting them is fine:
// - contacts: nothing points at a contact
// - Deleting a vendor or a supplier unlinks its contacts (like clients), so contacts don't block it.
// Deleting a client also unlinks its contacts and deletes its client jobs (if no work orders use them).
