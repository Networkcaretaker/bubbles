import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CalendarPlus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { Panel, Tile } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { DataList } from '../../components/ui/DataList';
import { DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { useListView } from '../../hooks/useListView';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useTableColumns } from '../../hooks/useTableColumns';
import { bookingHooks } from '../../hooks/bookingHooks';
import { clientHooks } from '../../hooks/clientHooks';
import {
  BOOKING_STATUS_OPTIONS,
  BOOKING_STATUS_TONES,
  bookingArrivalLabel,
  bookingReturnLabel,
  bookingSourceLabel,
  bookingStatusLabel,
  bookingWhen,
} from '../../functions/booking_functions';
import { matchesSearch } from '../../lib/search';
import type { Booking, BookingStatus } from '../../types/booking_interface';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import Form from './Form';
import type { BookingFormValues } from './Form';

const statusBadge = (booking: Booking) => <Badge tone={BOOKING_STATUS_TONES[booking.status]}>{bookingStatusLabel(booking.status)}</Badge>;

// Customers → Bookings (James, 2026-12-14): every booking, the open ones first, soonest first. Added by hand for now;
// the Client app and the website will add them later.
export default function Main() {
  const bookings = bookingHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const createBooking = bookingHooks.useCreate();

  const filters = useUrlFilters(['q', 'status']);
  const { q: search, status: statusFilter } = filters.values;
  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('bookings');
  const table = useTableColumns('bookings');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const clientName = (booking: Booking) => (booking.clientId ? clientNames.get(booking.clientId) : undefined);
  const summary = [search && `“${search}”`, statusFilter && bookingStatusLabel(statusFilter as BookingStatus)].filter((part): part is string => Boolean(part));

  const handleAdd = async (values: BookingFormValues) => {
    try {
      await createBooking.mutateAsync({ ...values, status: 'new', source: 'admin', notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`Booking for ${values.name} added`);
    setAdding(false);
  };

  const listFilter = (booking: Booking) =>
    matchesSearch(search, booking.name, booking.email, booking.phone, booking.details, clientName(booking)) && (!statusFilter || booking.status === statusFilter);
  const empty = <EmptyState icon={CalendarDays} title="No bookings yet" message="Add a booking with the button at the top." />;
  const noMatchMessage = 'No bookings match your search.';
  const columns = tableColumns(clientName);

  return (
    <Page
      title="Bookings"
      icon={CalendarDays}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={CalendarPlus} label="Add booking" active={adding} onClick={() => setAdding(!adding)} />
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
            <p className="text-lg font-bold text-white">New booking</p>
            <Form clients={clients} onSubmit={handleAdd} onCancel={() => setAdding(false)} submitLabel="Add booking" submitting={createBooking.isPending} />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search">
            <Input compact type="search" placeholder="Name, email or phone…" value={search} onChange={(e) => filters.set('q', e.target.value)} autoFocus />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={BOOKING_STATUS_OPTIONS} value={statusFilter} onChange={(e) => filters.set('status', e.target.value)} />
          </FilterField>
        </FilterPanel>
      )}

      {!adding && view === 'table' && (
        <DataTable
          query={bookings}
          getKey={(booking) => booking.id}
          columns={table.visible(columns)}
          rowLink={(booking) => `/bookings/${booking.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={bookings}
          getKey={(booking) => booking.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(booking) =>
            view === 'tiles' ? (
              <Tile to={`/bookings/${booking.id}`} title={booking.name} subtitle={bookingWhen(booking)} avatar={<Avatar name={booking.name} />} badge={statusBadge(booking)} />
            ) : (
              <Card
                booking={booking}
                clientName={clientName(booking)}
                expanded={expandedId === booking.id}
                onToggle={() => setExpandedId((current) => (current === booking.id ? null : booking.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the booking; its client is a link of its own
function tableColumns(clientName: (booking: Booking) => string | undefined): TableColumn<Booking>[] {
  return [
    { key: 'name', header: 'Name', sortValue: (booking) => booking.name, render: (booking) => <span className="font-medium text-white">{booking.name}</span> },
    { key: 'status', header: 'Status', sortValue: (booking) => bookingStatusLabel(booking.status), render: statusBadge },
    { key: 'date', header: 'Day', className: 'whitespace-nowrap', sortValue: (booking) => booking.date, render: bookingWhen },
    { key: 'arrival', header: 'Arrives', render: (booking) => bookingArrivalLabel(booking.arrival) },
    { key: 'return', header: 'Goes back', render: (booking) => bookingReturnLabel(booking.handBack) },
    {
      key: 'client',
      header: 'Client',
      sortValue: clientName,
      render: (booking) => {
        const name = clientName(booking);
        if (!name) return <span className="text-muted-300">Not a client</span>;
        return (
          <Link to={`/clients/${booking.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
            {name}
          </Link>
        );
      },
    },
    { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', render: (booking) => booking.phone || <span className="text-muted-300">No phone</span> },
    { key: 'source', header: 'Made in', sortValue: (booking) => bookingSourceLabel(booking.source), render: (booking) => bookingSourceLabel(booking.source) },
  ];
}
