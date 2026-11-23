import { useMemo, useState } from 'react';
import { Plus, Search, ShieldCheck } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, Input } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { BUILT_IN_ROLES, NEW_ROLE, canManageRoles, roleSummary } from '../../functions/role_functions';
import { roleHooks } from '../../hooks/roleHooks';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import type { RoleSummary } from '../../types/role_interface';
import Card from './Card';
import { RoleForm } from './Form';
import type { RoleValues } from './Form';

// Admin → Roles: the six built-in roles (fixed) and roles added here. Preparation for the roles and permissions
// task: added roles can't be given to users yet.
export default function Main() {
  const roles = roleHooks.useList();
  const { data: users = [] } = userHooks.useList();
  const { data: me } = useCurrentUser();
  const createRole = roleHooks.useCreate();
  const canManage = canManageRoles(me);

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const userCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const user of users) counts.set(user.role, (counts.get(user.role) ?? 0) + 1);
    return counts;
  }, [users]);

  const toggleFilter = () => {
    if (showFilter) setSearch(''); // Closing the filter also clears it
    setShowFilter(!showFilter);
  };

  const matches = (role: RoleSummary) => matchesSearch(search, role.name, role.description);
  const builtIn = BUILT_IN_ROLES.filter(matches);

  const card = (role: RoleSummary) => (
    <Card
      role={role}
      userCount={userCounts.get(role.id) ?? 0}
      expanded={expandedId === role.id}
      onToggle={() => setExpandedId((current) => (current === role.id ? null : role.id))}
    />
  );

  const handleAdd = async (values: RoleValues) => {
    try {
      await createRole.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    setAdding(false);
  };

  return (
    <Page
      title="Roles"
      icon={ShieldCheck}
      actions={
        <>
          {canManage && <IconButton icon={Plus} label="Add role" active={adding} onClick={() => setAdding(!adding)} />}
          {!adding && <IconButton icon={Search} label="Search" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New role</p>
            <RoleForm
              initial={NEW_ROLE}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add role"
              submitting={createRole.isPending}
            />
          </div>
        </Panel>
      )}

      {!adding && showFilter && (
        <Panel>
          <Field label="Search">
            <Input type="search" placeholder="Name or description…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
          </Field>
        </Panel>
      )}

      {!adding && (
        <>
          <p className="px-1 pt-1 text-sm font-medium text-accent-400">Added roles</p>
          <DataList
            query={roles}
            getKey={(role) => role.id}
            filter={(role) => matches(roleSummary(role))}
            empty={
              <EmptyState
                icon={ShieldCheck}
                title="No roles added yet"
                message={canManage ? 'Add one with the + button, e.g. Supervisor based on Operator.' : 'Owners can add roles here.'}
              />
            }
            noMatchMessage="No added roles match your search."
            renderItem={(role) => card(roleSummary(role))}
          />

          <p className="px-1 pt-1 text-sm font-medium text-accent-400">Built-in roles</p>
          {builtIn.length ? (
            <div className="space-y-2">
              {builtIn.map((role) => (
                <div key={role.id}>{card(role)}</div>
              ))}
            </div>
          ) : (
            <p className="px-1 text-xs text-muted-300">No built-in roles match your search.</p>
          )}
        </>
      )}
    </Page>
  );
}
