import { createCrudHooks } from './createCrudHooks';
import { equipmentService } from '../services/equipment_service';

export const equipmentHooks = createCrudHooks('equipment', equipmentService);
