import type { Timestamp } from './shared_interface';

export type UserRole = 
  | 'owner'
  | 'manager'
  | 'operator'
  | 'driver'
  | 'developer'
  | 'client'; // A login for the future client app (not staff: no permissions, not let into this app)

// How the user's name is shown: "James Price" or just "James"
export type NameDisplay = 'full' | 'first';

// Active or Disabled (James, 2026-11-23). Doesn't block anything yet: groundwork for stopping someone's access
// without deleting them. Keep in step with USER_STATUSES in functions/src/index.ts
export type UserStatus = 'active' | 'disabled';

export interface RolePermissions {
  // Staff Management
  canViewUsers: boolean;
  canCreateUsers: boolean;
  canEditUsers: boolean;
  canDeleteUsers: boolean;
  // Client Management
  canViewClients: boolean;
  canCreateClients: boolean;
  canEditClients: boolean;
  canDeleteClients: boolean;
};

// A person who can sign in to the app. The document id is the same as their login uid.
export interface AppUser {
  id: string;
  uid: string;
  name: string; // Shown everywhere: worked out from the parts below and nameDisplay (also the login's display name)
  nameFirst?: string; // Missing on users added before 2026-11-22 until converted (their `name` became nameFirst)
  nameLast?: string;
  nameDisplay?: NameDisplay; // Missing = 'full'
  email: string;
  phone: string;
  whatsapp?: boolean; // The phone number has WhatsApp (shows the WhatsApp button). Always false without a phone
  status?: UserStatus; // Missing = active
  role: UserRole;
  permissions?: RolePermissions;
  staffId?: string | null; // Future: their record in a staff collection (hours, wages…). Not used yet
  contactId?: string | null; // Future: for a client login, the contact it belongs to (the client through it). Not used yet
  timestamp?: Timestamp;
};
