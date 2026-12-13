import { orderBy } from 'firebase/firestore';
import { createCrudService } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Equipment } from '../types/equipment_interface';

const base = createCrudService<Equipment>('equipment', {
  label: 'equipment',
  labelPlural: 'equipment',
  sort: [orderBy('name')],
});

export const equipmentService = {
  ...base,

  // Refused while machines use it
  async remove(id: string): Promise<void> {
    const equipment = await base.getOne(id);
    await assertNotInUse(equipment.name, USED_BY.equipment, id, 'Move those machines to other equipment first.');
    await base.remove(id);
  },
};
