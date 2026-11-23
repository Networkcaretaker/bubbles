import { createCrudHooks } from './createCrudHooks';
import { roleService } from '../services/role_service';

export const roleHooks = createCrudHooks('roles', roleService);
