import type { AppUser, NameDisplay, UserRole, UserStatus, RolePermissions } from '../types/user_interface'
import type { BadgeTone } from '../components/ui/Badge'
import { labelFrom } from './shared_functions'
import { whatsappNumber } from './client_functions'

// Helper function to get default permissions based on role
export function getDefaultPermissions(role: UserRole): RolePermissions {
  const basePermissions: RolePermissions = {
    canViewUsers: false,
    canCreateUsers: false,
    canEditUsers: false,
    canDeleteUsers: false,
    canViewClients: false,
    canCreateClients: false,
    canEditClients: false,
    canDeleteClients: false
  };

  switch (role) {
    case 'owner':
      // Owner has all permissions
      return Object.keys(basePermissions).reduce((acc, key) => {
        acc[key as keyof RolePermissions] = true;
        return acc;
      }, {} as RolePermissions);

    case 'manager':
      return {
        ...basePermissions,
        canViewUsers: true,
        canCreateUsers: true,
        canEditUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
      };

    case 'operator':
      return {
        ...basePermissions,
        canViewUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
      };

    case 'driver':
      return {
        ...basePermissions,
        canViewUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
      };

    case 'developer':
      return {
        ...basePermissions,
        canViewUsers: true,
        canCreateUsers: true,
        canEditUsers: true,
        canDeleteUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
        canDeleteClients: true
      };

    default:
      return basePermissions;
  }
};

// Role names and badge colours for lists, forms and filters
export const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'owner', label: 'Owner' },
  { value: 'manager', label: 'Manager' },
  { value: 'operator', label: 'Operator' },
  { value: 'driver', label: 'Driver' },
  { value: 'developer', label: 'Developer' },
  { value: 'client', label: 'Client' },
];

export const NAME_DISPLAY_OPTIONS: { value: NameDisplay; label: string }[] = [
  { value: 'full', label: 'Full name' },
  { value: 'first', label: 'First name only' },
];

// The shown name: "James Price", or "James" for first name only (or when there's no last name).
// Keep in step with displayNameFrom() in functions/src/index.ts
export const displayNameFrom = (first = '', last = '', display: NameDisplay = 'full') =>
  display === 'first' || !last.trim() ? first.trim() : `${first.trim()} ${last.trim()}`;

// The name parts, for users added before first and last names (their whole name is the first name)
export const nameParts = (user: Partial<Pick<AppUser, 'name' | 'nameFirst' | 'nameLast' | 'nameDisplay'>>) => ({
  nameFirst: user.nameFirst ?? user.name ?? '',
  nameLast: user.nameLast ?? '',
  nameDisplay: user.nameDisplay ?? ('full' as NameDisplay),
});

export const ROLE_TONES: Record<UserRole, BadgeTone> = {
  owner: 'purple',
  manager: 'brand',
  operator: 'success',
  driver: 'warning',
  developer: 'redBlack',
  client: 'accent',
};

export const roleLabel = (role: UserRole) => labelFrom(ROLE_OPTIONS, role);

export const USER_STATUS_OPTIONS: { value: UserStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'disabled', label: 'Disabled' },
];

export const userStatus = (user: Pick<AppUser, 'status'>): UserStatus => user.status ?? 'active';

// The number for a WhatsApp link (with the country code), when the user has WhatsApp on their phone
export const whatsAppNumber = (user: Pick<AppUser, 'phone' | 'whatsapp'>) =>
  (user.whatsapp && whatsappNumber(user.phone)) || '';

// Saved permissions, or the role's defaults for older records that don't have any
export const permissionsFor = (user: { role: UserRole; permissions?: RolePermissions }): RolePermissions =>
  user.permissions ?? getDefaultPermissions(user.role);


// Owners and developers (James, 2026-12-03: "for now the developer is an owner"): full access, and the same
// protection, e.g. only an owner or developer can set an owner's or developer's password.
// Keep in step with isTopRole() in functions/src/permissions.ts
export const TOP_ROLES: UserRole[] = ['owner', 'developer'];
export const isTopRole = (role: UserRole | null | undefined) => Boolean(role && TOP_ROLES.includes(role));
