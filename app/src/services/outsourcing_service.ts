import { doc, orderBy, runTransaction } from 'firebase/firestore';
import type { Transaction } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, friendlyError, listWhere, updatedFields } from './firebase/crud';
import type { RecordChanges } from './firebase/crud';
import { logRecord } from './activity_service';
import { batchService, linesAndServices } from './batch_service';
import type { Batch, BatchItemLine } from '../types/batch_interface';
import type { Outsourcing, VendorInvoice } from '../types/outsourcing_interface';
import type { VendorPaymentMethod } from '../types/vendor_interface';
import { batchLabel, itemCount } from '../functions/batch_functions';
import { isOpenOutsourcing, isWithVendor } from '../functions/outsourcing_functions';
import { toDayString } from '../functions/work_order_functions';

const base = createCrudService<Outsourcing>('outsourcing', {
  label: 'outsourcing record',
  sort: [orderBy('timestamp.createdAt', 'desc')], // Newest first
});

// What staff fill in when sending a batch out; the rest comes from the batch
export type NewOutsourcing = Pick<Outsourcing, 'batchId' | 'vendorId' | 'serviceIds' | 'goingOut' | 'comingBack' | 'expectedBackDate' | 'vendorReference' | 'goingOutDate'>;

// What came back: a count per item line (in all, not just today)
export interface CheckIn {
  returned: Record<string, number>; // By line id
  closeMissing: boolean; // The rest isn't coming back
  ironing: boolean; // It needs our ironing, else it's ready to pack
  returnedDate: string;
  returnedBy: NonNullable<Outsourcing['returnedBy']> | null;
}

async function readBoth(transaction: Transaction, id: string) {
  const recordRef = doc(db, 'outsourcing', id);
  const record = (await transaction.get(recordRef)).data() as Outsourcing | undefined;
  if (!record) throw new AppError('This outsourcing record no longer exists.', 'not-found');
  const batchRef = doc(db, 'batches', record.batchId);
  const batch = (await transaction.get(batchRef)).data() as Batch | undefined;
  if (!batch) throw new AppError('This batch no longer exists. It may have been deleted.', 'not-found');
  return { record, recordRef, batch, batchRef };
}

const newestFirst = (records: Outsourcing[]) => records.sort((a, b) => (b.timestamp?.createdAt ?? '').localeCompare(a.timestamp?.createdAt ?? ''));

export const outsourcingService = {
  ...base,

  // A record for a batch going out (status To send). One open record per batch at a time.
  async create(data: NewOutsourcing): Promise<Outsourcing> {
    if (!data.vendorId) throw new AppError('Choose the vendor.', 'invalid');
    const batch = await batchService.getOne(data.batchId);
    if (!itemCount(batch.itemLines ?? [])) throw new AppError('The batch has no items to send.', 'invalid');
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

  // Sent: the batch is now At vendor (and its work order keeps waiting for it). What went is saved on the record, so it
  // still shows once the items have moved on. The record and the batch change together.
  async send(id: string, sentDate = toDayString(new Date())): Promise<void> {
    let batch: Batch;
    try {
      batch = await runTransaction(db, async (transaction) => {
        const { record, recordRef, batch, batchRef } = await readBoth(transaction, id);
        if (record.status !== 'to-send') throw new AppError('It has already been sent.', 'invalid');
        const lines = batch.itemLines ?? [];
        if (!lines.length) throw new AppError('The batch has no items to send.', 'invalid');
        const changed = updatedFields();
        transaction.update(recordRef, { status: 'sent', sentDate, sentLines: lines, sentCount: itemCount(lines), ...changed });
        transaction.update(batchRef, { status: 'at-vendor', queue: null, ...changed });
        return batch;
      });
    } catch (error) {
      throw friendlyError('send the batch to the vendor', error);
    }
    logRecord('status', 'outsourcing', 'outsourcing record', id, batchLabel(batch), { detail: 'Sent' });
    await batchService.syncWorkOrder(batch.workOrderId);
  },

  // Back from vendor (James, 2026-12-14): how many of each line have come back, in all. When some are still with the
  // vendor the count is saved and the batch stays At vendor. When everything is back (or the rest isn't coming:
  // closeMissing, which takes them off the batch) the record is Checked and the batch goes on to Dried, for packing, or
  // Ready to iron. The record and the batch change together, so one can't be left behind.
  async checkIn(id: string, { returned, closeMissing, ironing, returnedDate, returnedBy }: CheckIn): Promise<'checked' | 'waiting'> {
    let result: { batch: Batch; closed: boolean };
    try {
      result = await runTransaction(db, async (transaction) => {
        const { record, recordRef, batch, batchRef } = await readBoth(transaction, id);
        if (!isWithVendor(record)) throw new AppError('This isn’t with the vendor any more.', 'invalid');
        const changed = updatedFields();
        // The batch has already moved on (only older records, from before that was stopped): just close the record
        if (batch.status !== 'at-vendor') {
          transaction.update(recordRef, { status: 'checked', returnedDate, returnedCount: record.returnedCount ?? record.sentCount, returnedBy, ...changed });
          return { batch, closed: true };
        }
        const lines = batch.itemLines ?? [];
        const back = (line: BatchItemLine) => returned[line.id] ?? 0;
        if (lines.some((line) => !Number.isInteger(back(line)) || back(line) < 0 || back(line) > line.quantity)) {
          throw new AppError('Check the counts: they can’t be more than went out.', 'invalid');
        }
        const returnedCount = lines.reduce((sum, line) => sum + back(line), 0);
        if (returnedCount === 0) throw new AppError('Enter how many items came back.', 'invalid');
        const missing = itemCount(lines) - returnedCount;
        const closed = missing === 0 || closeMissing;
        transaction.update(recordRef, {
          sentLines: lines.map((line) => ({ ...line, returned: back(line) })),
          returnedCount,
          returnedBy,
          ...(closed ? { status: 'checked', returnedDate } : {}),
          ...changed,
        });
        if (closed) {
          const kept = lines.map((line) => ({ ...line, quantity: back(line) })).filter((line) => line.quantity > 0);
          transaction.update(batchRef, { status: ironing ? 'ready-to-iron' : 'dried', backFromVendor: { ironing }, ...(missing ? linesAndServices(batch, kept) : {}), ...changed });
        }
        return { batch, closed };
      });
    } catch (error) {
      throw friendlyError('check the batch back in', error);
    }
    logRecord('status', 'outsourcing', 'outsourcing record', id, batchLabel(result.batch), { detail: result.closed ? 'Back from the vendor' : 'Partly back' });
    await batchService.syncWorkOrder(result.batch.workOrderId);
    return result.closed ? 'checked' : 'waiting';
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
