import { orderBy } from 'firebase/firestore';
import { createCrudService } from './firebase/crud';
import type { Equipment } from '../types/equipment_interface';

// Nothing points at equipment yet. When runs and ironing records do (workflow Phase 5),
// add 'equipment' to USED_BY in relationships.ts and check it in remove(), like services do.
export const equipmentService = createCrudService<Equipment>('equipment', {
  label: 'equipment',
  labelPlural: 'equipment',
  sort: [orderBy('name')],
});
