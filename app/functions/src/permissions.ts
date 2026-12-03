// Roles and permissions.
// Keep in step with getDefaultPermissions() in app/src/functions/user_functions.ts

// client: a login for the future client app (linked to a contact). Not staff: no permissions, and the Firestore
// rules don't count it as staff
export const ROLES = ['owner', 'manager', 'operator', 'driver', 'developer', 'client'] as const;
export type UserRole = (typeof ROLES)[number];

export interface RolePermissions {
  canViewUsers: boolean;
  canCreateUsers: boolean;
  canEditUsers: boolean;
  canDeleteUsers: boolean;
  canViewClients: boolean;
  canCreateClients: boolean;
  canEditClients: boolean;
  canDeleteClients: boolean;
}

const none: RolePermissions = {
  canViewUsers: false,
  canCreateUsers: false,
  canEditUsers: false,
  canDeleteUsers: false,
  canViewClients: false,
  canCreateClients: false,
  canEditClients: false,
  canDeleteClients: false,
};

const all: RolePermissions = Object.fromEntries(Object.keys(none).map((key) => [key, true])) as unknown as RolePermissions;

export function getDefaultPermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'owner':
    case 'developer':
      return { ...all };
    case 'manager':
      return {
        ...none,
        canViewUsers: true,
        canCreateUsers: true,
        canEditUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
      };
    case 'operator':
    case 'driver':
      return {
        ...none,
        canViewUsers: true,
        canViewClients: true,
        canCreateClients: true,
        canEditClients: true,
      };
    default:
      return { ...none };
  }
}

export const isRole = (value: unknown): value is UserRole =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

// Owners and developers (James, 2026-12-03: "for now the developer is an owner"): full access, and the same
// protection. Only an owner or developer can add one, change one's role, details or password, or delete one.
// Keep in step with isTopRole() in app/src/functions/user_functions.ts
export const TOP_ROLES: readonly UserRole[] = ['owner', 'developer'];
export const isTopRole = (role: unknown): boolean => typeof role === 'string' && (TOP_ROLES as readonly string[]).includes(role);
