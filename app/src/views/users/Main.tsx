import { useState } from 'react';
import { Search, UserCog, UserPlus, WandSparkles } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { MenuButton } from '../../components/ui/MenuButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useTableColumns } from '../../hooks/useTableColumns';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { labelFrom } from '../../functions/shared_functions';
import { matchesSearch } from '../../lib/search';
import { ROLE_OPTIONS, ROLE_TONES, USER_STATUS_OPTIONS, displayNameFrom, permissionsFor, roleLabel, userStatus } from '../../functions/user_functions';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import type { AppUser, UserRole, UserStatus } from '../../types/user_interface';
import Card from './Card';
import Form from './Form';
import { UserWizard } from './UserWizard';
import type { UserFormValues } from './Form';

export default function Main() {
  const users = userHooks.useList();
  const addUser = userHooks.useAddUser();
  const { data: me } = useCurrentUser();
  const permissions = me ? permissionsFor(me) : null;

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'role', 'status']);
  const { q: search, role, status } = filters.values;

  const [adding, setAdding] = useState(false);
  const [wizard, setWizard] = useState(false); // The step-by-step Add user wizard (full screen)
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('users');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('users');

  const summary = [
    search && `“${search}”`,
    role && roleLabel(role as UserRole),
    status && labelFrom(USER_STATUS_OPTIONS, status as UserStatus),
  ].filter((part): part is string => Boolean(part));

  const toggleCard = (id: string) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  const displayName = (user: AppUser) => (user.id === me?.id ? `${user.name} (you)` : user.name);
  const listFilter = (user: AppUser) =>
    matchesSearch(search, user.name, user.nameFirst, user.nameLast, user.email, user.phone) && (!role || user.role === role) && (!status || userStatus(user) === status);
  const empty = <EmptyState icon={UserCog} title="No users yet" />;
  const noMatchMessage = 'No users match your search.';

  const handleAdd = async (values: UserFormValues) => {
    try {
      await addUser.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${displayNameFrom(values.nameFirst, values.nameLast, values.nameDisplay)} added. They can now sign in with their email and password.`);
    setAdding(false);
  };

  const columns = tableColumns(displayName);

  return (
    <Page
      title="Users"
      icon={UserCog}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          {/* + opens a menu: the usual form or the step-by-step wizard. While the form shows, + closes it. */}
          {permissions?.canCreateUsers &&
            (adding ? (
              <IconButton icon={UserPlus} label="Close the form" active onClick={() => setAdding(false)} />
            ) : (
              <MenuButton
                icon={UserPlus}
                label="Add user"
                menuLabel="Add"
                options={[
                  { key: 'form', label: 'New user', icon: UserPlus, onSelect: () => setAdding(true) },
                  { key: 'wizard', label: 'User wizard', icon: WandSparkles, onSelect: () => setWizard(true) },
                ]}
              />
            ))}
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton
              icon={Search}
              label="Search and filter"
              active={showFilter}
              dot={filters.active && !showFilter}
              onClick={() => setShowFilter(!showFilter)}
            />
          )}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New user</p>
            <Form mode="create" onSubmit={handleAdd} onCancel={() => setAdding(false)} submitting={addUser.isPending} />
          </div>
        </Panel>
      )}

      {/* While adding a user, only the form is shown */}
      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search" wide>
            <Input
              compact
              type="search"
              placeholder="Name, email or phone…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Role">
            <Select compact placeholder="All roles" options={ROLE_OPTIONS} value={role} onChange={(e) => filters.set('role', e.target.value)} />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={USER_STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={users}
          getKey={(user) => user.id}
          columns={table.visible(columns)}
          rowLink={(user) => `/users/${user.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={users}
          getKey={(user) => user.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(user) =>
            view === 'tiles' ? (
              <Tile
                to={`/users/${user.id}`}
                title={displayName(user)}
                subtitle={userStatus(user) === 'disabled' ? `Disabled · ${user.email}` : user.email}
                avatar={<Avatar name={user.name} />}
                badge={<Badge tone={ROLE_TONES[user.role]}>{roleLabel(user.role)}</Badge>}
              />
            ) : (
              <Card
                user={user}
                isMe={user.id === me?.id}
                expanded={expandedId === user.id}
                onToggle={() => toggleCard(user.id)}
              />
            )
          }
        />
      )}

      {wizard && <UserWizard onClose={() => setWizard(false)} />}
    </Page>
  );
}

// Table view (desktop only): name, email, phone and role; a row opens the user. Name, email and role can be sorted.
function tableColumns(displayName: (user: AppUser) => string): TableColumn<AppUser>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (user) => user.name,
      render: (user) => (
        <div className="flex items-center gap-2">
          <Avatar name={user.name} size="sm" />
          <span className="font-medium text-white">{displayName(user)}</span>
        </div>
      ),
    },
    { key: 'email', header: 'Email', sortValue: (user) => user.email, render: (user) => user.email },
    {
      key: 'phone',
      header: 'Phone',
      className: 'whitespace-nowrap',
      render: (user) => user.phone || <span className="text-muted-300">No phone</span>,
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (user) => roleLabel(user.role),
      render: (user) => <Badge tone={ROLE_TONES[user.role]}>{roleLabel(user.role)}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (user) => userStatus(user),
      render: (user) =>
        userStatus(user) === 'disabled' ? <Badge tone="muted">Disabled</Badge> : <span className="text-muted-300">Active</span>,
    },
  ];
}
