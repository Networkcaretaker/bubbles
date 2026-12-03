import { useState } from 'react';
import { CalendarDays, Clock, Mail, Phone, Search, UserPlus, UserRoundCog } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { Card, CardAction, CardActions, CardSection, DetailRow, Panel } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { staffHooks } from '../../hooks/staffHooks';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { canManageStaff, NEW_STAFF, STAFF_STATUS_OPTIONS, staffStatusInfo, workDates } from '../../functions/staff_functions';
import { labelFrom } from '../../functions/shared_functions';
import { matchesSearch } from '../../lib/search';
import { toast } from '../../stores/toastStore';
import type { NamedStaff, StaffStatus, StaffValues } from '../../types/staff_interface';
import { StaffForm } from './Form';

// Staff → Staff: the people who work at the laundry. Not every user is staff (developers, clients later): owners and
// managers pick a user and add their work details. The Timeclock and Hours use this list.
export default function Main() {
  const staff = staffHooks.useNamed();
  const create = staffHooks.useCreate();
  const { data: me } = useCurrentUser();
  const { data: users } = userHooks.useList();
  const canManage = canManageStaff(me);

  const filters = useUrlFilters(['q', 'status']);
  const { q: search, status } = filters.values;
  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('staff', ['cards', 'table']);

  const summary = [search && `“${search}”`, status && labelFrom(STAFF_STATUS_OPTIONS, status as StaffStatus)].filter((part): part is string => Boolean(part));
  const listFilter = (member: NamedStaff) => matchesSearch(search, member.name, member.email, member.phone) && (!status || member.status === status);
  const empty = (
    <EmptyState
      icon={UserRoundCog}
      title="No staff yet"
      message={canManage ? 'Add the people who work at the laundry with the + button: pick their user, then their work details.' : 'Owners and managers add staff here.'}
    />
  );

  const handleAdd = async (values: StaffValues) => {
    try {
      await create.mutateAsync(values);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${users?.find((user) => user.id === values.userId)?.name ?? 'Staff member'} added`);
    setAdding(false);
  };

  const columns: TableColumn<NamedStaff>[] = [
    {
      key: 'name',
      header: 'Name',
      sortValue: (member) => member.name,
      render: (member) => (
        <div className="flex items-center gap-2">
          <Avatar name={member.name} size="sm" />
          <span className="font-medium text-white">{member.name}</span>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (member) => member.phone || <span className="text-muted-300">No phone</span> },
    { key: 'dates', header: 'Worked', sortValue: (member) => member.startDate ?? '', render: (member) => workDates(member) || <span className="text-muted-300">–</span> },
    {
      key: 'contract',
      header: 'Contract',
      sortValue: (member) => String(member.contractHours ?? 0).padStart(4, '0'),
      render: (member) => (member.contractHours ? `${member.contractHours}h a week` : <span className="text-muted-300">–</span>),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (member) => member.status,
      render: (member) => <Badge tone={staffStatusInfo(member.status).tone}>{staffStatusInfo(member.status).label}</Badge>,
    },
  ];

  return (
    <Page
      title="Staff"
      icon={UserRoundCog}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          {canManage && <IconButton icon={UserPlus} label={adding ? 'Close the form' : 'Add staff member'} active={adding} onClick={() => setAdding(!adding)} />}
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && (
            <IconButton icon={Search} label="Search and filter" active={showFilter} dot={filters.active && !showFilter} onClick={() => setShowFilter(!showFilter)} />
          )}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New staff member</p>
            <StaffForm initial={NEW_STAFF} onSubmit={handleAdd} onCancel={() => setAdding(false)} submitting={create.isPending} submitLabel="Add" />
          </div>
        </Panel>
      )}

      {!adding && showFilter && (
        <FilterPanel onClear={filters.clear} canClear={filters.active}>
          <FilterField label="Search" wide>
            <Input compact type="search" placeholder="Name, job title or phone…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={STAFF_STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable query={staff} getKey={(member) => member.id} columns={columns} rowLink={(member) => `/staff/${member.id}`} filter={listFilter} empty={empty} noMatchMessage="No staff match your search." />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={staff}
          getKey={(member) => member.id}
          filter={listFilter}
          empty={empty}
          noMatchMessage="No staff match your search."
          renderItem={(member) => (
            <Card
              title={member.userId === me?.id ? `${member.name} (you)` : member.name}
              subtitle={workDates(member) || undefined}
              avatar={<Avatar name={member.name} />}
              badge={<Badge tone={staffStatusInfo(member.status).tone}>{staffStatusInfo(member.status).label}</Badge>}
              expanded={expandedId === member.id}
              onToggle={() => setExpandedId(expandedId === member.id ? null : member.id)}
            >
              <CardSection>
                <DetailRow icon={Phone}>{member.phone || <span className="text-muted-300">No phone</span>}</DetailRow>
                <DetailRow icon={Mail}>{member.email || <span className="text-muted-300">No email</span>}</DetailRow>
                <DetailRow icon={CalendarDays}>{workDates(member) || <span className="text-muted-300">Start date not set</span>}</DetailRow>
                <DetailRow icon={Clock}>{member.contractHours ? `${member.contractHours} hours a week` : <span className="text-muted-300">Contracted hours not set</span>}</DetailRow>
              </CardSection>
              <CardActions>
                <CardAction icon={UserRoundCog} label={`Open ${member.name}`} to={`/staff/${member.id}`} />
              </CardActions>
            </Card>
          )}
        />
      )}
    </Page>
  );
}
