import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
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

// Client Jobs point at wash programs (overrides); process steps will too (Phase 5: add them to USED_BY then).
export const washProgramService = {
  ...base,

  // Refused while a Client Job uses the program as an override
  async remove(id: string): Promise<void> {
    const program = await base.getOne(id);
    await assertNotInUse(program.name, USED_BY['wash-programs'], id, 'Change those overrides first, or set it to Inactive.');
    await base.remove(id);
  },

  async create(data: NewRecord<WashProgram>) {
    await assertDefaultsFree(data.defaultFor);
    return base.create({ ...data, productIds: productIdsOf(data.products) });
  },

  async update(id: string, changes: RecordChanges<WashProgram>) {
    await assertDefaultsFree(changes.defaultFor, id);
    return base.update(id, changes.products ? { ...changes, productIds: productIdsOf(changes.products) } : changes);
  },
};
