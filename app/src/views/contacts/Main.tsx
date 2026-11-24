import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Contact as ContactIcon, Search, UserPlus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { DataTable } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { useListView } from '../../hooks/useListView';
import { contactRoleLabel } from '../../functions/client_functions';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { clientHooks, contactHooks } from '../../hooks/clientHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import type { Contact } from '../../types/contact_interface';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import Form from './Form';
import type { ContactFormValues } from './Form';

// Special values for the "Linked to" filter; anything else is one client's or vendor's id
const NOT_LINKED = '__none';
const ANY_CLIENT = '__clients';
const ANY_VENDOR = '__vendors';

export default function Main() {
  const contacts = contactHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: vendors = [] } = vendorHooks.useList();
  const createContact = contactHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [linkFilter, setLinkFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('contacts');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const vendorNames = useMemo(() => new Map(vendors.map((vendor) => [vendor.id, vendor.name])), [vendors]);
  const linkedName = (contact: Contact) =>
    contact.clientId ? clientNames.get(contact.clientId) : contact.vendorId ? vendorNames.get(contact.vendorId) : undefined;

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setLinkFilter('');
    }
    setShowFilter(!showFilter);
  };

  const handleAdd = async (values: ContactFormValues) => {
    try {
      await createContact.mutateAsync({ ...values, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    setAdding(false);
  };

  const matchesLink = (contact: Contact) => {
    switch (linkFilter) {
      case '':
        return true;
      case NOT_LINKED:
        return !contact.clientId && !contact.vendorId;
      case ANY_CLIENT:
        return Boolean(contact.clientId);
      case ANY_VENDOR:
        return Boolean(contact.vendorId);
      default:
        return contact.clientId === linkFilter || contact.vendorId === linkFilter;
    }
  };

  const listFilter = (contact: Contact) =>
    matchesSearch(search, contact.name, contact.email, contact.phone, linkedName(contact)) && matchesLink(contact);
  const empty = <EmptyState icon={ContactIcon} title="No contacts yet" message="Add a contact with the button at the top." />;
  const noMatchMessage = 'No contacts match your search.';

  return (
    <Page
      title="Contacts"
      icon={ContactIcon}
      actions={
        <>
          <IconButton icon={UserPlus} label="Add contact" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New contact</p>
            <Form
              clients={clients}
              vendors={vendors}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add contact"
              submitting={createContact.isPending}
            />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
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
            <Field label="Linked to">
              <Select
                placeholder="Anyone"
                options={[
                  { value: NOT_LINKED, label: 'Not linked' },
                  { value: ANY_CLIENT, label: 'Any client' },
                  { value: ANY_VENDOR, label: 'Any vendor' },
                  ...clients.map((client) => ({ value: client.id, label: `Client · ${client.name}` })),
                  ...vendors.map((vendor) => ({ value: vendor.id, label: `Vendor · ${vendor.name}` })),
                ]}
                value={linkFilter}
                onChange={(e) => setLinkFilter(e.target.value)}
              />
            </Field>
          </FieldRow>
        </Panel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={contacts}
          getKey={(contact) => contact.id}
          columns={tableColumns(linkedName)}
          rowLink={(contact) => `/contacts/${contact.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={contacts}
          getKey={(contact) => contact.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(contact) =>
            view === 'tiles' ? (
              <Tile
                to={`/contacts/${contact.id}`}
                title={contact.name}
                subtitle={linkedName(contact) ?? 'Not linked'}
                avatar={<Avatar name={contact.name} />}
                badge={contact.role ? <Badge>{contactRoleLabel(contact.role)}</Badge> : undefined}
              />
            ) : (
              <Card
                contact={contact}
                linkedName={linkedName(contact)}
                expanded={expandedId === contact.id}
                onToggle={() => setExpandedId((current) => (current === contact.id ? null : contact.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the contact; the linked client or vendor is a link of its own
function tableColumns(linkedName: (contact: Contact) => string | undefined): TableColumn<Contact>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortValue: (contact) => contact.name,
      render: (contact) => (
        <div className="flex items-center gap-2">
          <Avatar name={contact.name} size="sm" />
          <span className="font-medium text-white">{contact.name}</span>
        </div>
      ),
    },
    {
      key: 'linked',
      header: 'Linked to',
      sortValue: (contact) => linkedName(contact),
      render: (contact) => {
        const name = linkedName(contact);
        const page = contact.clientId ? `/clients/${contact.clientId}` : contact.vendorId ? `/vendors/${contact.vendorId}` : undefined;
        if (!name || !page) return <span className="text-muted-300">Not linked</span>;
        return (
          <Link to={page} className="hover:text-accent-300 hover:underline">
            {name}
          </Link>
        );
      },
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (contact) => (contact.role ? contactRoleLabel(contact.role) : undefined),
      render: (contact) => (contact.role ? <Badge>{contactRoleLabel(contact.role)}</Badge> : null),
    },
    {
      key: 'phone',
      header: 'Phone',
      className: 'whitespace-nowrap',
      render: (contact) => contact.phone || <span className="text-muted-300">No phone</span>,
    },
    { key: 'email', header: 'Email', render: (contact) => contact.email || <span className="text-muted-300">No email</span> },
  ];
}
