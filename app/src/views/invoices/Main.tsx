import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Search } from 'lucide-react';
import type { Invoice } from '../../types/invoice_interface';
import { Page } from '../../components/ui/Page';
import { Tile } from '../../components/ui/Card';
import { Badge, IconAvatar } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataList } from '../../components/ui/DataList';
import { DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { EmptyState } from '../../components/ui/States';
import { Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay, labelFrom } from '../../functions/shared_functions';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES, invoiceCredit, invoiceDue, invoicePaymentStatus, isPayable } from '../../functions/payment_functions';
import Card, { InvoiceBadges } from './Card';
import { correctionText } from '../../functions/invoice_functions';

const SERIES_OPTIONS = [
  { value: 'F', label: 'Full invoices (F)' },
  { value: 'T', label: 'Simplified / tickets (T)' },
  { value: 'R', label: 'Corrective (R)' },
];

const PAYMENT_FILTER_OPTIONS = [
  { value: 'due', label: 'Unpaid or part paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'credit', label: 'Credit to move or refund' },
];

const matchesPayment = (invoice: Invoice, filter: string) =>
  !filter || (filter === 'due' ? invoiceDue(invoice) > 0 : filter === 'paid' ? isPayable(invoice) && invoiceDue(invoice) === 0 : invoiceCredit(invoice) > 0);

// Every invoice issued, newest first. Invoices are issued from their work order; they're never edited or deleted.
export default function Main() {
  const invoices = invoiceHooks.useList();

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'series', 'payment', 'year']);
  const { q: search, series, payment, year } = filters.values;

  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('invoices');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('invoices');

  const years = [...new Set((invoices.data ?? []).map((invoice) => String(invoice.year)))].sort().reverse();

  const summary = [
    search && `“${search}”`,
    series && labelFrom(SERIES_OPTIONS, series),
    payment && labelFrom(PAYMENT_FILTER_OPTIONS, payment),
    year,
  ].filter((part): part is string => Boolean(part));

  const listFilter = (invoice: Invoice) =>
    matchesSearch(search, invoice.code, invoice.customer.name, invoice.customer.taxId) &&
    (!series || invoice.series === series) &&
    (!year || String(invoice.year) === year) &&
    matchesPayment(invoice, payment);
  const empty = <EmptyState icon={Receipt} title="No invoices yet" message="Invoices are issued from a work order once its charges are confirmed." />;
  const noMatchMessage = 'No invoices match your search or filters.';

  return (
    <Page
      title="Invoices"
      icon={Receipt}
      subtitle={<FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <ViewSwitcher view={view} views={views} onChange={setView} />
          <IconButton
            icon={Search}
            label="Search and filter"
            active={showFilter}
            dot={filters.active && !showFilter}
            onClick={() => setShowFilter(!showFilter)}
          />
        </>
      }
    >
      {showFilter && (
        <FilterPanel
          onClear={filters.clear}
          canClear={filters.active}
          footer={view === 'table' && <ColumnPicker choices={table.choices(COLUMNS)} onToggle={table.toggle} />}
        >
          <FilterField label="Search">
            <Input
              compact
              type="search"
              placeholder="Number, client or tax number…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Series">
            <Select compact placeholder="All" options={SERIES_OPTIONS} value={series} onChange={(e) => filters.set('series', e.target.value)} />
          </FilterField>
          <FilterField label="Payment">
            <Select compact placeholder="All" options={PAYMENT_FILTER_OPTIONS} value={payment} onChange={(e) => filters.set('payment', e.target.value)} />
          </FilterField>
          <FilterField label="Year">
            <Select
              compact
              placeholder="All"
              options={years.map((value) => ({ value, label: value }))}
              value={year}
              onChange={(e) => filters.set('year', e.target.value)}
            />
          </FilterField>
        </FilterPanel>
      )}

      {view === 'table' && (
        <DataTable
          query={invoices}
          getKey={(invoice) => invoice.id}
          columns={table.visible(COLUMNS)}
          rowLink={(invoice) => `/invoices/${invoice.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {view !== 'table' && (
        <DataList
          query={invoices}
          getKey={(invoice) => invoice.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(invoice) =>
            view === 'tiles' ? (
              <Tile
                to={`/invoices/${invoice.id}`}
                title={invoice.customer.name}
                subtitle={`${invoice.code} · ${formatEuro(invoice.total)}`}
                avatar={<IconAvatar icon={Receipt} />}
                badge={<InvoiceBadges invoice={invoice} inline />}
              />
            ) : (
              <Card
                invoice={invoice}
                expanded={expandedId === invoice.id}
                onToggle={() => setExpandedId((current) => (current === invoice.id ? null : invoice.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the invoice; the customer links to the client
const COLUMNS: TableColumn<Invoice>[] = [
  {
    key: 'code',
    header: 'Invoice',
    className: 'whitespace-nowrap',
    sortValue: (invoice) => invoice.code,
    render: (invoice) => <span className="font-medium text-white">{invoice.code}</span>,
  },
  {
    key: 'customer',
    header: 'Customer',
    sortValue: (invoice) => invoice.customer.name,
    render: (invoice) => (
      <Link to={`/clients/${invoice.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
        {invoice.customer.name}
      </Link>
    ),
  },
  {
    key: 'date',
    header: 'Date',
    className: 'whitespace-nowrap',
    sortValue: (invoice) => invoice.issueDate,
    render: (invoice) => formatDay(invoice.issueDate),
  },
  {
    key: 'total',
    header: 'Total',
    className: 'whitespace-nowrap text-right',
    sortValue: (invoice) => invoice.total,
    render: (invoice) => <span className={`font-medium ${invoice.total < 0 ? 'text-warning-300' : 'text-white'}`}>{formatEuro(invoice.total)}</span>,
  },
  {
    key: 'due',
    header: 'Due',
    className: 'whitespace-nowrap text-right',
    sortValue: (invoice) => invoiceDue(invoice),
    render: (invoice) => (invoiceDue(invoice) > 0 ? formatEuro(invoiceDue(invoice)) : <span className="text-muted-300">–</span>),
  },
  {
    key: 'correction',
    header: 'Correction',
    sortValue: (invoice) => correctionText(invoice),
    render: (invoice) => correctionText(invoice) || <span className="text-muted-300">–</span>,
  },
  { key: 'status', header: 'Status', render: (invoice) => <InvoiceBadges invoice={invoice} inline /> },
];

// One invoice as a compact row, on the client's and work order's pages
export function InvoiceRow({ invoice }: { invoice: Invoice }) {
  return (
    <Link
      to={`/invoices/${invoice.id}`}
      className={`flex items-center gap-2 rounded-lg border border-accent-500/40 bg-brand-900/60 px-3 py-2 text-sm hover:border-accent-300 ${invoice.status === 'corrected' ? 'opacity-70' : ''}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-white">
          {invoice.code} · {invoice.customer.name}
        </span>
        <span className="block text-xs text-muted-300">
          {formatDay(invoice.issueDate)}
          {invoice.correctsCode && ` · cancels ${invoice.correctsCode}`}
          {invoice.correctedByCode && ` · cancelled by ${invoice.correctedByCode}`}
        </span>
      </span>
      {isPayable(invoice) && <Badge tone={PAYMENT_STATUS_TONES[invoicePaymentStatus(invoice)]}>{PAYMENT_STATUS_LABELS[invoicePaymentStatus(invoice)]}</Badge>}
      {invoiceCredit(invoice) > 0 && <Badge tone="warning">Credit {formatEuro(invoiceCredit(invoice))}</Badge>}
      {invoice.correctsId && <Badge tone="warning">Corrective</Badge>}
      {invoice.status === 'corrected' && <Badge tone="muted">Corrected</Badge>}
      <span className={`shrink-0 font-bold ${invoice.total < 0 ? 'text-warning-300' : 'text-accent-100'}`}>{formatEuro(invoice.total)}</span>
    </Link>
  );
}
