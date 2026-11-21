import { useState } from 'react';
import { Mail, Phone, Search, UserCog, UserPlus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { DataTable, TableAction } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { WhatsApp } from '../../components/ui/IconSets';
import { matchesSearch } from '../../lib/search';
import { ROLE_OPTIONS, ROLE_TONES, permissionsFor, roleLabel } from '../../functions/user_functions';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import type { AppUser } from '../../types/user_interface';
import Card from './Card';
import Form from './Form';
import type { UserFormValues } from './Form';

export default function Main() {
  const users = userHooks.useList();
  const addUser = userHooks.useAddUser();
  const { data: me } = useCurrentUser();
  const permissions = me ? permissionsFor(me) : null;

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('users');

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setRole('');
    }
    setShowFilter(!showFilter);
  };

  const toggleCard = (id: string) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  const displayName = (user: AppUser) => (user.id === me?.id ? `${user.name} (you)` : user.name);
  const listFilter = (user: AppUser) =>
    matchesSearch(search, user.name, user.email, user.phone) && (!role || user.role === role);
  const empty = <EmptyState icon={UserCog} title="No users yet" />;
  const noMatchMessage = 'No users match your search.';

  const handleAdd = async (values: UserFormValues) => {
    try {
      await addUser.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added. They can now sign in with their email and password.`);
    setAdding(false);
  };

  return (
    <Page
      title="Users"
      icon={UserCog}
      actions={
        <>
          {permissions?.canCreateUsers && (
            <IconButton icon={UserPlus} label="Add user" active={adding} onClick={() => setAdding(!adding)} />
          )}
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />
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
        <Panel>
          <FieldRow>
            <Field label="Search">
              <Input
                type="search"
                placeholder="Name, email or phone…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <Field label="Role">
              <Select placeholder="All roles" options={ROLE_OPTIONS} value={role} onChange={(e) => setRole(e.target.value)} />
            </Field>
          </FieldRow>
        </Panel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={users}
          getKey={(user) => user.id}
          columns={tableColumns(displayName)}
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
                subtitle={user.email}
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
    </Page>
  );
}

// Table view (desktop only): name, email, phone, role and quick contact. Name, email and role can be sorted.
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
      key: 'actions',
      header: '',
      className: 'w-0 whitespace-nowrap',
      render: (user) => {
        const whatsapp = user.phone?.replace(/\D/g, '');
        return (
          <div className="flex justify-end gap-1">
            {user.phone && <TableAction icon={Phone} label={`Call ${user.name}`} href={`tel:${user.phone}`} />}
            <TableAction icon={Mail} label={`Email ${user.name}`} href={`mailto:${user.email}`} />
            {whatsapp && (
              <TableAction icon={WhatsApp} label={`WhatsApp ${user.name}`} href={`https://wa.me/${whatsapp}`} />
            )}
          </div>
        );
      },
    },
  ];
}
