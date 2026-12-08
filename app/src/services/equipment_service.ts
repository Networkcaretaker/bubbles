import { doc, orderBy, updateDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, friendlyError, updatedFields } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Equipment, EquipmentAutoRun } from '../types/equipment_interface';

const base = createCrudService<Equipment>('equipment', {
  label: 'equipment',
  labelPlural: 'equipment',
  sort: [orderBy('name')],
});

export const equipmentService = {
  ...base,

  // Turns Auto Run on (with who and when) or off (null, with why). Not in the activity log: it changes often.
  async setAutoRun(id: string, autoRun: EquipmentAutoRun | null, reason = 'Stopped'): Promise<void> {
    try {
      const at = new Date().toISOString();
      await updateDoc(doc(db, 'equipment', id), { autoRun, autoRunStop: autoRun ? null : { at, reason }, ...updatedFields(at) });
    } catch (error) {
      throw friendlyError(autoRun ? 'turn Auto Run on' : 'stop Auto Run', error);
    }
  },

  // Refused once process steps have used it (they're its history)
  async remove(id: string): Promise<void> {
    const equipment = await base.getOne(id);
    await assertNotInUse(equipment.name, USED_BY.equipment, id, 'Set it to Out of service instead.');
    await base.remove(id);
  },
};
