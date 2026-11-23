import { orderBy } from 'firebase/firestore';
import { AppError, createCrudService } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import type { Role } from '../types/role_interface';
import { BUILT_IN_ROLES, ROLE_BASE_OPTIONS, ROLE_TONE_OPTIONS } from '../functions/role_functions';

// Added roles (Admin → Roles). The built-in roles live in code, not here (see types/role_interface.ts).
const base = createCrudService<Role>('roles', { label: 'role', sort: [orderBy('name')] });

// A role needs a name no other role has (built-in or added), a known colour and a built-in role to start from
async function checked<T extends Partial<Role>>(data: T, id?: string): Promise<T> {
  const result: T = { ...data };
  if ('name' in data) {
    const name = (data.name ?? '').trim();
    if (!name) throw new AppError('A role needs a name.', 'invalid');
    const key = name.toLowerCase();
    const taken =
      BUILT_IN_ROLES.some((role) => role.name.toLowerCase() === key) ||
      (await base.getAll()).some((role) => role.id !== id && role.name.trim().toLowerCase() === key);
    if (taken) throw new AppError(`There's already a role called ${name}.`, 'invalid');
    result.name = name;
  }
  if ('description' in data) result.description = (data.description ?? '').trim();
  if ('tone' in data && !ROLE_TONE_OPTIONS.some((option) => option.value === data.tone)) {
    throw new AppError('Choose a colour for the role.', 'invalid');
  }
  if ('basedOn' in data && !ROLE_BASE_OPTIONS.some((option) => option.value === data.basedOn)) {
    throw new AppError('Choose the built-in role it starts from.', 'invalid');
  }
  return result;
}

export const roleService = {
  ...base,

  create: async (data: NewRecord<Role>) => base.create(await checked(data)),

  update: async (id: string, changes: RecordChanges<Role>) => base.update(id, await checked(changes, id)),

  // Refused while any user has the role (not possible yet: users can't be given added roles until permissions)
  async remove(id: string): Promise<void> {
    const role = await base.getOne(id);
    await assertNotInUse(role.name, [{ collection: 'users', field: 'role', label: 'user' }], id, 'Give them another role first.');
    await base.remove(id);
  },
};
