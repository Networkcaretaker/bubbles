import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import type { WashProgram } from '../types/wash_program_interface';
import type { ItemCategory } from '../types/item_interface';
import { productIdsOf, takenDefaults } from '../functions/washing_functions';
import { itemCategoryLabel } from '../functions/catalog_functions';

const base = createCrudService<WashProgram>('wash-programs', { label: 'wash program', sort: [orderBy('name')] });

// Each item category can only be the default of one program. The form already stops this; this is the safety net.
async function assertDefaultsFree(defaultFor: ItemCategory[] | undefined, exceptId?: string) {
  if (!defaultFor?.length) return;
  const taken = takenDefaults(await base.getAll(), exceptId);
  const clash = defaultFor.find((category) => taken.has(category));
  if (clash) {
    throw new AppError(
      `${itemCategoryLabel(clash)} already uses ${taken.get(clash)!.name} as its default. Remove it there first.`,
      'default-taken',
    );
  }
}

// Nothing points at a wash program yet. When Client Jobs (overrides) and process steps do,
// add 'wash-programs' to USED_BY in relationships.ts and check it in remove().
export const washProgramService = {
  ...base,

  async create(data: NewRecord<WashProgram>) {
    await assertDefaultsFree(data.defaultFor);
    return base.create({ ...data, productIds: productIdsOf(data.products) });
  },

  async update(id: string, changes: RecordChanges<WashProgram>) {
    await assertDefaultsFree(changes.defaultFor, id);
    return base.update(id, changes.products ? { ...changes, productIds: productIdsOf(changes.products) } : changes);
  },
};
