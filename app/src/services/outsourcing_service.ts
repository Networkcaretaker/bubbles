import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService, listWhere } from './firebase/crud';
import type { RecordChanges } from './firebase/crud';
import { batchService } from './batch_service';
import type { Outsourcing, VendorInvoice } from '../types/outsourcing_interface';
import type { VendorPaymentMethod } from '../types/vendor_interface';
import { itemCount } from '../functions/batch_functions';
import { isOpenOutsourcing } from '../functions/outsourcing_functions';
import { toDayString } from '../functions/work_order_functions';

const base = createCrudService<Outsourcing>('outsourcing', {
  label: 'outsourcing record',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
});

// What staff fill in when sending a batch out; the rest comes from the batch
export type NewOutsourcing = Pick<Outsourcing, 'batchId' | 'vendorId' | 'serviceIds' | 'goingOut' | 'comingBack' | 'expectedBackDate' | 'vendorReference' | 'goingOutDate'>;

const newestFirst = (records: Outsourcing[]) => records.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));

export const outsourcingService = {
  ...base,

  // A record for a batch going out (status To send). One open record per batch at a time.
  async create(data: NewOutsourcing): Promise<Outsourcing> {
    if (!data.vendorId) throw new AppError('Choose the vendor.', 'invalid');
    const batch = await batchService.getOne(data.batchId);
    const open = (await outsourcingService.getForBatch(batch.id)).filter(isOpenOutsourcing);
    if (open.length) throw new AppError('This batch is already with a vendor (or about to be). Check that one back in first.', 'invalid');
    return base.create({
      ...data,
      vendorReference: data.vendorReference.trim(),
      workOrderId: batch.workOrderId,
      clientId: batch.clientId,
      clientJobId: batch.clientJobId,
      status: 'to-send',
      sentDate: null,
      returnedDate: null,
      sentCount: itemCount(batch.itemLines ?? []),
      returnedCount: null,
      notes: [],
    });
  },

  update(id: string, changes: RecordChanges<Outsourcing>) {
    return base.update(id, changes.vendorReference !== undefined ? { ...changes, vendorReference: changes.vendorReference.trim() } : changes);
  },

  // Sent: the batch is now At vendor (and its work order keeps waiting for it)
  async send(id: string, sentDate = toDayString(new Date())): Promise<Outsourcing> {
    const record = await base.getOne(id);
    if (record.status !== 'to-send') throw new AppError('It has already been sent.', 'invalid');
    const saved = await base.update(id, { status: 'sent', sentDate });
    await batchService.update(record.batchId, { status: 'at-vendor' });
    return saved;
  },

  // Back from the vendor, with how many came back (checked against what went out)
  async markReturned(id: string, returnedCount: number, returnedDate = toDayString(new Date())): Promise<Outsourcing> {
    const record = await base.getOne(id);
    if (record.status !== 'sent') throw new AppError('Only something that was sent can come back.', 'invalid');
    if (!Number.isInteger(returnedCount) || returnedCount < 0) throw new AppError('Enter how many items came back.', 'invalid');
    return base.update(id, { status: 'returned', returnedDate, returnedCount });
  },

  // Checked in: the batch moves on to Packing (if it's still At vendor)
  async check(id: string): Promise<Outsourcing> {
    const record = await base.getOne(id);
    if (record.status !== 'returned') throw new AppError('Mark it returned first.', 'invalid');
    const saved = await base.update(id, { status: 'checked' });
    const batch = await batchService.getOne(record.batchId);
    if (batch.status === 'at-vendor') await batchService.update(batch.id, { status: 'packing' });
    return saved;
  },

  // The vendor's invoice: base + IVA must make the total (to the cent). Pass null to remove it.
  async setInvoice(id: string, invoice: VendorInvoice | null): Promise<Outsourcing> {
    if (invoice) {
      if (!invoice.number.trim()) throw new AppError('Enter the invoice number.', 'invalid');
      if (!invoice.date) throw new AppError('Enter the invoice date.', 'invalid');
      const amounts = [invoice.base, invoice.ivaRate, invoice.ivaAmount, invoice.total];
      if (amounts.some((amount) => !Number.isFinite(amount) || amount < 0)) throw new AppError('Amounts must be numbers, 0 or more.', 'invalid');
      if (Math.abs(invoice.base + invoice.ivaAmount - invoice.total) > 0.011) throw new AppError('Base + IVA must add up to the total.', 'invalid');
    }
    return base.update(id, { invoice: invoice ? { ...invoice, number: invoice.number.trim() } : null });
  },

  // Paid (they invoice each job and we pay straight away)
  async markPaid(id: string, paymentMethod: VendorPaymentMethod | null, paidDate = toDayString(new Date())): Promise<Outsourcing> {
    const record = await base.getOne(id);
    if (!record.invoice) throw new AppError('Add their invoice first.', 'invalid');
    return base.update(id, { invoice: { ...record.invoice, paidDate, paymentMethod } });
  },

  // Only before it's sent; after that it's the batch's history
  async remove(id: string): Promise<void> {
    const record = await base.getOne(id);
    if (record.status !== 'to-send') throw new AppError('It has been sent, so it’s kept as the batch’s history.', 'in-use');
    await base.remove(id);
  },

  getForBatch: async (batchId: string) => newestFirst(await listWhere<Outsourcing>('outsourcing', 'batchId', batchId, "load the batch's outsourcing")),
  getForWorkOrder: async (workOrderId: string) => newestFirst(await listWhere<Outsourcing>('outsourcing', 'workOrderId', workOrderId, "load the work order's outsourcing")),
  getForVendor: async (vendorId: string) => newestFirst(await listWhere<Outsourcing>('outsourcing', 'vendorId', vendorId, "load the vendor's outsourcing")),
};
