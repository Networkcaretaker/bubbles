import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Plus, Receipt, Search, Truck } from 'lucide-react';
import type { PaymentInput } from '../../services/payment_service';
import type { Trip } from '../../types/trip_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section, Tile } from '../../components/ui/Card';
import { IconAvatar } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataList } from '../../components/ui/DataList';
import { DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { matchesSearch } from '../../lib/search';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import type { Payment, PaymentMethod } from '../../types/payment_interface';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Form';
import { EmptyState } from '../../components/ui/States';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDate, formatDay, labelFrom } from '../../functions/shared_functions';
import { PAYMENT_METHOD_OPTIONS, invoiceCredit, invoiceDue, paymentMethodLabel, sumAmounts } from '../../functions/payment_functions';
import { tripKindLabel } from '../../functions/trip_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { clientHooks } from '../../hooks/clientHooks';
import { tripHooks } from '../../hooks/deliveryHooks';
import { toast } from '../../stores/toastStore';
import { RecordPaymentForm } from './RecordPaymentForm';
import type { PaymentPreset } from './RecordPaymentForm';
import Card, { InvoiceLinks, PaymentBadges } from './Card';

// Type filter: payments in, refunds out, or taken by the driver on a trip
const KIND_OPTIONS = [
  { value: 'in', label: 'Payments' },
  { value: 'out', label: 'Refunds' },
  { value: 'driver', label: 'Taken by the driver' },
];
const matchesKind = (payment: Payment, kind: string) => !kind || (kind === 'driver' ? Boolean(payment.tripId) : payment.direction === kind);

// Money received (Phase 10b): what's owed, driver's payments still to record, record a payment, and every payment
export default function Main() {
  const payments = paymentHooks.useList();
  const { data: invoices = [] } = invoiceHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: trips = [] } = tripHooks.useList();
  const record = paymentHooks.useRecord();
  const [recording, setRecording] = useState<{ clientId: string; preset?: PaymentPreset } | null>(null);
  const [choosing, setChoosing] = useState(false); // Record payment opened: choose the client
  const recordingOpen = choosing || Boolean(recording);

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'method', 'kind', 'client']);
  const { q: search, method, kind, client: clientFilter } = filters.values;
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('payments');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('payments');

  const clientName = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const owed = sumAmounts(invoices.map(invoiceDue));
  const credit = sumAmounts(invoices.map(invoiceCredit));
  // Driver's payments noted on a trip but not recorded yet (the work order had no invoice then)
  const toRecord = trips.filter((trip): trip is Trip & { payment: NonNullable<Trip['payment']> } => Boolean(trip.payment && !trip.payment.paymentId));
  const clientsOwing = clients.filter((client) => invoices.some((invoice) => invoice.clientId === client.id && invoiceDue(invoice) > 0));

  const nameOf = (payment: Payment) => clientName.get(payment.clientId) ?? 'Client';
  const summary = [
    search && `“${search}”`,
    method && paymentMethodLabel(method as PaymentMethod),
    kind && labelFrom(KIND_OPTIONS, kind),
    clientFilter && (clientName.get(clientFilter) ?? 'Client'),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (payment: Payment) =>
    matchesSearch(search, nameOf(payment), payment.reference, payment.note, ...payment.allocations.map((entry) => entry.invoiceCode)) &&
    (!method || payment.method === method) &&
    matchesKind(payment, kind) &&
    (!clientFilter || payment.clientId === clientFilter);
  const empty = <EmptyState icon={Banknote} title="No payments recorded yet" message="Record one with the + button at the top." />;
  const noMatchMessage = 'No payments match your search or filters.';
  const columns = tableColumns(nameOf);

  const toggleRecording = () => {
    if (choosing || recording) {
      setChoosing(false);
      setRecording(null);
    } else setChoosing(true);
  };

  const handleRecord = async (input: PaymentInput) => {
    try {
      await record.mutateAsync(input);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Payment recorded');
    setRecording(null);
    setChoosing(false);
  };

  return (
    <Page
      title="Payments"
      icon={Banknote}
      subtitle={!recordingOpen && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="Record payment" active={recordingOpen} onClick={toggleRecording} />
          {!recordingOpen && <ViewSwitcher view={view} views={views} onChange={setView} />}
          {!recordingOpen && (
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
      {!recordingOpen && showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(columns)} onToggle={table.toggle} />}
        >
          <FilterField label="Search">
            <Input
              compact
              type="search"
              placeholder="Client, invoice, reference or note…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Method">
            <Select compact placeholder="All" options={PAYMENT_METHOD_OPTIONS} value={method} onChange={(e) => filters.set('method', e.target.value)} />
          </FilterField>
          <FilterField label="Type">
            <Select compact placeholder="All" options={KIND_OPTIONS} value={kind} onChange={(e) => filters.set('kind', e.target.value)} />
          </FilterField>
          <FilterField label="Client">
            <Select
              compact
              placeholder="All clients"
              options={clients.map((client) => ({ value: client.id, label: client.name }))}
              value={clientFilter}
              onChange={(e) => filters.set('client', e.target.value)}
            />
          </FilterField>
        </FilterPanel>
      )}

      {/* The button opens Invoices filtered to unpaid or part paid; the credit opens those with credit to move or refund */}
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 text-sm text-accent-100">
            Owed to you: <span className="font-bold text-white">{formatEuro(owed)}</span>
            {credit > 0 && (
              <>
                {' · '}
                <Link to="/invoices?payment=credit" className="text-warning-300 hover:text-warning-200">
                  client credit to move or refund {formatEuro(credit)}
                </Link>
              </>
            )}
          </p>
          {owed > 0 && (
            <Link
              to="/invoices?payment=due"
              className="flex items-center gap-1.5 rounded-md border border-accent-500 bg-gradient-to-t from-brand-700/60 to-brand-800/60 px-3 py-1.5 text-sm font-medium text-accent-400 transition-colors hover:border-accent-300 hover:text-accent-300"
            >
              <Receipt className="h-4 w-4" />
              Unpaid invoices
            </Link>
          )}
        </div>
      </Panel>

      {/* Choose a client, then their unpaid invoices */}
      {(choosing || recording) && (
        <Section title="Record payment">
          {!recording && (
            <Field label="Client" hint="Clients with unpaid invoices">
              <Select
                placeholder="Choose…"
                options={clientsOwing.map((client) => ({ value: client.id, label: client.name }))}
                value=""
                onChange={(e) => e.target.value && setRecording({ clientId: e.target.value })}
              />
            </Field>
          )}
          {recording && (
            <>
              <p className="font-bold text-white">{clientName.get(recording.clientId) ?? 'Client'}</p>
              <RecordPaymentForm
                key={`${recording.clientId}-${recording.preset?.tripId ?? ''}`}
                clientId={recording.clientId}
                invoices={invoices.filter((invoice) => invoice.clientId === recording.clientId)}
                preset={recording.preset}
                submitting={record.isPending}
                onSubmit={handleRecord}
                onCancel={() => {
                  setRecording(null);
                  setChoosing(false);
                }}
              />
            </>
          )}
        </Section>
      )}

      {toRecord.length > 0 && (
        <Section title={`Driver’s payments to record (${toRecord.length})`}>
          <p className="text-xs text-muted-300">Taken on a trip before the work order had an invoice. Record each once its invoice is issued.</p>
          {toRecord.map((trip) => (
            <div key={trip.id} className="flex items-center gap-2 border-l-2 border-warning-400 pl-3">
              <Truck className="h-4 w-4 shrink-0 text-warning-300" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-bold">{clientName.get(trip.clientId) ?? 'Client'}</span>
                <span className="block text-xs text-muted-300">
                  {tripKindLabel(trip.kind)} {formatDate(trip.payment.at)} · {paymentMethodLabel(trip.payment.method)} {formatEuro(trip.payment.amount)}
                  {trip.payment.note && ` · ${trip.payment.note}`} ·{' '}
                  <Link to={`/work-orders/${trip.workOrderId}`} className="hover:text-accent-300">
                    work order
                  </Link>
                </span>
              </span>
              <Button
                variant="secondary"
                onClick={() =>
                  setRecording({
                    clientId: trip.clientId,
                    preset: { amount: trip.payment.amount, method: trip.payment.method, note: trip.payment.note || `Taken by ${trip.payment.by.name}`, tripId: trip.id },
                  })
                }
              >
                Record
              </Button>
            </div>
          ))}
        </Section>
      )}

      {!recordingOpen && view === 'table' && (
        <DataTable
          query={payments}
          getKey={(payment) => payment.id}
          columns={table.visible(columns)}
          rowLink={(payment) => `/payments/${payment.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!recordingOpen && view !== 'table' && (
        <DataList
          query={payments}
          getKey={(payment) => payment.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(payment) =>
            view === 'tiles' ? (
              <Tile
                to={`/payments/${payment.id}`}
                title={formatEuro(payment.amount)}
                subtitle={`${nameOf(payment)} · ${formatDay(payment.date)}`}
                avatar={<IconAvatar icon={Banknote} />}
                badge={<PaymentBadges payment={payment} inline />}
              />
            ) : (
              <Card
                payment={payment}
                clientName={nameOf(payment)}
                expanded={expandedId === payment.id}
                onToggle={() => setExpandedId((current) => (current === payment.id ? null : payment.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the payment; the client and invoices are links of their own
function tableColumns(clientName: (payment: Payment) => string): TableColumn<Payment>[] {
  return [
    {
      key: 'date',
      header: 'Date',
      className: 'whitespace-nowrap',
      sortValue: (payment) => payment.date,
      render: (payment) => <span className="font-medium text-white">{formatDay(payment.date)}</span>,
    },
    {
      key: 'client',
      header: 'Client',
      sortValue: (payment) => clientName(payment),
      render: (payment) => (
        <Link to={`/clients/${payment.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
          {clientName(payment)}
        </Link>
      ),
    },
    { key: 'method', header: 'Method', sortValue: (payment) => paymentMethodLabel(payment.method), render: (payment) => paymentMethodLabel(payment.method) },
    { key: 'invoices', header: 'Invoices', render: (payment) => <InvoiceLinks payment={payment} /> },
    {
      key: 'amount',
      header: 'Amount',
      className: 'whitespace-nowrap text-right',
      sortValue: (payment) => payment.amount,
      render: (payment) => (
        <span className={`font-medium ${payment.direction === 'out' ? 'text-warning-300' : 'text-white'}`}>{formatEuro(payment.amount)}</span>
      ),
    },
    { key: 'reference', header: 'Reference', render: (payment) => payment.reference || <span className="text-muted-300">–</span> },
    { key: 'note', header: 'Note', render: (payment) => payment.note || <span className="text-muted-300">–</span> },
    {
      key: 'by',
      header: 'Recorded by',
      sortValue: (payment) => payment.createdBy?.name,
      render: (payment) => payment.createdBy?.name ?? <span className="text-muted-300">–</span>,
    },
    { key: 'type', header: 'Type', render: (payment) => <PaymentBadges payment={payment} inline /> },
  ];
}
