import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService, listWhere } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import type { PackageLine } from '../types/package_interface';

const base = createCrudService<PackageLine>('packages', {
  label: 'package line',
  sort: [orderBy('timestamp.createdAt', 'desc')],
});

function validate(line: Partial<Pick<PackageLine, 'description' | 'quantity'>>) {
  if (line.description !== undefined && !line.description.trim()) throw new AppError('Describe the package, e.g. Superking Set.', 'invalid');
  if (line.quantity !== undefined && (!Number.isInteger(line.quantity) || line.quantity < 1)) {
    throw new AppError('How many packages? A whole number, 1 or more.', 'invalid');
  }
}

// Oldest first, as they were packed
const inPackingOrder = (lines: PackageLine[]) => lines.sort((a, b) => (a.timestamp?.createdAt ?? '').localeCompare(b.timestamp?.createdAt ?? ''));

export const packageService = {
  ...base,

  create(data: NewRecord<PackageLine>) {
    validate(data);
    return base.create({ ...data, description: data.description.trim() });
  },

  update(id: string, changes: RecordChanges<PackageLine>) {
    validate(changes);
    return base.update(id, changes.description !== undefined ? { ...changes, description: changes.description.trim() } : changes);
  },

  getForBatch: async (batchId: string) => inPackingOrder(await listWhere<PackageLine>('packages', 'batchId', batchId, "load the batch's packages")),
  getForWorkOrder: async (workOrderId: string) => inPackingOrder(await listWhere<PackageLine>('packages', 'workOrderId', workOrderId, "load the work order's packages")),
};
