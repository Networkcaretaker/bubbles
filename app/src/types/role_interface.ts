import type { BadgeTone } from '../components/ui/Badge';
import type { CreatedBy, Timestamp } from './shared_interface';
import type { UserRole } from './user_interface';

// A built-in staff role a new role can start from. Owner (full control) and Client (not staff) aren't offered.
export type RoleBase = Exclude<UserRole, 'owner' | 'client'>;

// A role added in Admin → Roles, stored in 'roles' (James, 2026-11-23). The six built-in roles (owner, manager,
// operator, driver, developer, client) stay in code (functions/role_functions.ts) so the Firebase rules can rely on
// them; they can't be edited or deleted.
// Preparation only for now: users can't be given an added role yet, and its permissions aren't editable yet. When
// they are, `basedOn` says which built-in role's permissions it starts from and which fixed rules apply to it.
export interface Role {
  id: string;
  name: string; // e.g. "Supervisor"
  description: string;
  tone: BadgeTone; // Badge colour
  basedOn: RoleBase;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy;
}

// One row of the Roles list: a built-in role or an added one
export interface RoleSummary {
  id: string; // The UserRole for built-in roles, the record id for added ones
  name: string;
  description: string;
  tone: BadgeTone;
  builtIn: boolean;
  basedOn?: RoleBase;
}
