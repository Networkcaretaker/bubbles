import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Info, Lock, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { PERMISSION_GROUPS, builtInRole, canManageRoles, isBuiltInRole, roleSummary } from '../../functions/role_functions';
import { getDefaultPermissions } from '../../functions/user_functions';
import { roleHooks } from '../../hooks/roleHooks';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import type { Role, RoleSummary } from '../../types/role_interface';
import type { UserRole } from '../../types/user_interface';
import { RoleForm } from './Form';
import type { RoleValues } from './Form';

// /roles/:id — a built-in role (id is the role, e.g. /roles/manager; read only) or an added role (editable)
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const builtIn = isBuiltInRole(id);
  const roleQuery = roleHooks.useOne(builtIn ? undefined : id);
  const navigate = useNavigate();

  const backButton = <IconButton icon={ArrowLeft} label="Back to roles" onClick={() => navigate('/roles')} />;

  if (builtIn) return <RoleView summary={builtInRole(id)} backButton={backButton} />;

  if (roleQuery.isLoading) {
    return (
      <BasePage title="Role" icon={ShieldCheck} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (roleQuery.error || !roleQuery.data) {
    return (
      <BasePage title="Role" icon={ShieldCheck} actions={backButton}>
        <ErrorState message={roleQuery.error?.message ?? 'Role not found.'} onRetry={() => roleQuery.refetch()} />
      </BasePage>
    );
  }
  return <RoleView summary={roleSummary(roleQuery.data)} role={roleQuery.data} backButton={backButton} />;
}

function RoleView({ summary, role, backButton }: { summary: RoleSummary; role?: Role; backButton: ReactNode }) {
  const navigate = useNavigate();
  const { data: me } = useCurrentUser();
  const { data: users = [] } = userHooks.useList();
  const updateRole = roleHooks.useUpdate();
  const removeRole = roleHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<'details'>();
  const canManage = Boolean(role) && canManageRoles(me);

  const roleUsers = users.filter((user) => user.role === summary.id);
  // Built-in roles: their own permissions. Added roles: the ones they start from, for now.
  const permissionsFrom: UserRole = summary.builtIn ? (summary.id as UserRole) : (summary.basedOn ?? 'operator');
  const permissions = getDefaultPermissions(permissionsFrom);

  const save = async (values: RoleValues) => {
    if (!role) return;
    try {
      await updateRole.mutateAsync({ id: role.id, changes: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Role saved');
    setEditing(null);
  };

  const handleDelete = async () => {
    if (!role) return;
    const confirmed = await confirmDialog({
      title: `Delete ${role.name}?`,
      message: 'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeRole.mutateAsync(role.id);
    } catch {
      return;
    }
    toast.success(`${role.name} deleted`);
    navigate('/roles');
  };

  return (
    <BasePage
      title={summary.name}
      icon={ShieldCheck}
      actions={
        <>
          {canManage && <IconButton icon={Trash2} label="Delete role" onClick={handleDelete} disabled={removeRole.isPending} />}
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{summary.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{summary.builtIn ? 'Built-in role' : 'Added role'}</p>
          </div>
          <Badge tone={summary.tone}>{summary.name}</Badge>
        </div>
      </Panel>

      <Section title="Details" actions={canManage && editButton('details', 'Edit role')}>
        {editing === 'details' && role ? (
          <RoleForm
            initial={{ name: role.name, description: role.description, tone: role.tone, basedOn: role.basedOn }}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            submitting={updateRole.isPending}
          />
        ) : (
          <>
            <p className={summary.description ? '' : 'text-muted-300'}>{summary.description || 'No description'}</p>
            {summary.builtIn ? (
              <DetailRow icon={Lock}>Built-in: can’t be edited or deleted. Some of its access is fixed in the security rules.</DetailRow>
            ) : (
              <DetailRow icon={Info}>Based on {builtInRole(permissionsFrom).name}</DetailRow>
            )}
          </>
        )}
      </Section>

      <Section title="Permissions">
        <p className="text-muted-300">
          {summary.builtIn
            ? 'What this role can do today. Choosing permissions per role comes with the roles and permissions task.'
            : `For now the same as ${builtInRole(permissionsFrom).name}. Choosing permissions per role comes with the roles and permissions task.`}
        </p>
        {PERMISSION_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="font-medium text-accent-300">{group.title}</p>
            <div className="grid grid-cols-2 gap-1 md:grid-cols-4">
              {group.items.map((item) => {
                const allowed = permissions[item.key];
                const Icon = allowed ? Check : X;
                return (
                  <span key={item.key} className={`flex items-center gap-1 ${allowed ? '' : 'text-muted-300'}`}>
                    <Icon className={`h-3 w-3 shrink-0 ${allowed ? 'text-success-400' : ''}`} />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </Section>

      <Section title={`Users${roleUsers.length ? ` (${roleUsers.length})` : ''}`}>
        {roleUsers.length === 0 ? (
          <p className="text-muted-300">
            {summary.builtIn ? 'No users have this role.' : 'Added roles can’t be given to users yet (that comes with permissions).'}
          </p>
        ) : (
          roleUsers.map((user) => (
            <Link key={user.id} to={`/users/${user.id}`} className="flex items-center gap-2 hover:text-accent-300">
              <UserRound className="h-3 w-3 shrink-0" />
              <span className="font-bold">{user.name}</span>
            </Link>
          ))
        )}
      </Section>

      {role && <RecordSection timestamp={role.timestamp} createdBy={role.createdBy} updatedBy={role.updatedBy} />}
    </BasePage>
  );
}
