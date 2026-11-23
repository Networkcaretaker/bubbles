import type { BadgeTone } from '../components/ui/Badge';
import type { AppUser, RolePermissions, UserRole } from '../types/user_interface';
import type { Role, RoleBase, RoleSummary } from '../types/role_interface';
import { ROLE_OPTIONS, ROLE_TONES } from './user_functions';

// What each built-in role is for (shown in Admin → Roles)
const BUILT_IN_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Full control of the business, including other owners.',
  manager: 'Runs the day to day: work, clients and staff (but not owners).',
  operator: 'Laundry staff: work orders, batches and clients.',
  driver: 'Collections and deliveries.',
  developer: 'Builds and maintains the app. Full access.',
  client: 'A login for the future client app. Not staff: can’t use this app.',
};

export const BUILT_IN_ROLES: RoleSummary[] = ROLE_OPTIONS.map(({ value, label }) => ({
  id: value,
  name: label,
  description: BUILT_IN_DESCRIPTIONS[value],
  tone: ROLE_TONES[value],
  builtIn: true,
}));

export const isBuiltInRole = (id: string | undefined): id is UserRole => BUILT_IN_ROLES.some((role) => role.id === id);

export const builtInRole = (id: UserRole) => BUILT_IN_ROLES.find((role) => role.id === id) as RoleSummary;

export const roleSummary = (role: Role): RoleSummary => ({
  id: role.id,
  name: role.name,
  description: role.description,
  tone: role.tone,
  builtIn: false,
  basedOn: role.basedOn,
});

// Built-in roles a new role can start from
export const ROLE_BASE_OPTIONS: { value: RoleBase; label: string }[] = ROLE_OPTIONS.filter(
  (option): option is { value: RoleBase; label: string } => option.value !== 'owner' && option.value !== 'client',
);

export const ROLE_TONE_OPTIONS: { value: BadgeTone; label: string }[] = [
  { value: 'accent', label: 'Teal' },
  { value: 'brand', label: 'Blue' },
  { value: 'success', label: 'Green' },
  { value: 'warning', label: 'Amber' },
  { value: 'danger', label: 'Red' },
  { value: 'purple', label: 'Purple' },
  { value: 'muted', label: 'Grey' },
];

export const NEW_ROLE: Pick<Role, 'name' | 'description' | 'tone' | 'basedOn'> = {
  name: '',
  description: '',
  tone: 'accent',
  basedOn: 'operator',
};

// Who can add, edit and delete added roles (also checked in firestore.rules). Until the roles and permissions
// task: owners and developers.
export const canManageRoles = (user: Pick<AppUser, 'role'> | null | undefined) =>
  user?.role === 'owner' || user?.role === 'developer';

// The permissions shown on a role's page, grouped
export const PERMISSION_GROUPS: { title: string; items: { key: keyof RolePermissions; label: string }[] }[] = [
  {
    title: 'Users',
    items: [
      { key: 'canViewUsers', label: 'See users' },
      { key: 'canCreateUsers', label: 'Add users' },
      { key: 'canEditUsers', label: 'Edit users' },
      { key: 'canDeleteUsers', label: 'Delete users' },
    ],
  },
  {
    title: 'Clients',
    items: [
      { key: 'canViewClients', label: 'See clients' },
      { key: 'canCreateClients', label: 'Add clients' },
      { key: 'canEditClients', label: 'Edit clients' },
      { key: 'canDeleteClients', label: 'Delete clients' },
    ],
  },
];
