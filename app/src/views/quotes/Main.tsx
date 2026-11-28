import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Plus, Search } from 'lucide-react';
import type { Quote } from '../../types/quote_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Tile } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { IconAvatar } from '../../components/ui/Badge';
import { FilterSummary } from '../../components/ui/FilterSummary';
import { FilterField, FilterPanel } from '../../components/ui/FilterPanel';
import { ColumnPicker } from '../../components/ui/ColumnPicker';
import { DataList } from '../../components/ui/DataList';
import { DataTable, cellLinkClass } from '../../components/ui/DataTable';
import type { TableColumn } from '../../components/ui/DataTable';
import { ViewSwitcher } from '../../components/ui/ListView';
import { Input, Select } from '../../components/ui/Form';
import { EmptyState } from '../../components/ui/States';
import { matchesSearch } from '../../lib/search';
import { useListView } from '../../hooks/useListView';
import { useTableColumns } from '../../hooks/useTableColumns';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { QUOTE_STATUS_OPTIONS, isExpired, quoteNumber, quoteStatusLabel } from '../../functions/quote_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDueDate, workOrderNumber } from '../../functions/work_order_functions';
import { plural } from '../../functions/shared_functions';
import type { QuoteStatus } from '../../types/quote_interface';
import { quoteHooks } from '../../hooks/quoteHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { toast } from '../../stores/toastStore';
import { QuoteDetailsForm } from './Form';
import Card, { QuoteBadges } from './Card';

// What a quote offers: "fixed €120.00", "10% off · 3 prices"
const offerText = (quote: Quote) =>
  [
    quote.fixedPrice !== null ? `fixed ${formatEuro(quote.fixedPrice)}` : '',
    quote.discountPercent ? `${quote.discountPercent}% off` : '',
    quote.prices.length ? plural(quote.prices.length, 'price') : '',
  ]
    .filter(Boolean)
    .join(' · ') || 'No prices yet';

// "Until Fri 30 Jun 2027", "Expired Fri 30 Jun 2026" or "No expiry"
const validText = (quote: Quote) =>
  quote.validUntil ? `${isExpired(quote) ? 'Expired' : 'Until'} ${formatDueDate(quote.validUntil)}` : 'No expiry';

// Billing → Quotes (Phase 8e): every quote, newest first
export default function Main() {
  const navigate = useNavigate();
  const quotes = quoteHooks.useList();
  const createQuote = quoteHooks.useCreate();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();

  // Filters live in the address and stay applied when the panel closes; they show under the title
  const filters = useUrlFilters(['q', 'status', 'client']);
  const { q: search, status, client: clientFilter } = filters.values;

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { view, setView, views } = useListView('quotes');
  // Table columns chosen in the filter panel (desktop), remembered on this device
  const table = useTableColumns('quotes');

  const clientNames = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobName = useMemo(() => new Map(jobs.map((job) => [job.id, job.name])), [jobs]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);

  const clientName = (quote: Quote) => clientNames.get(quote.clientId) ?? 'Deleted client';
  // What the quote covers: one work order, one Client Job (or its next work order), or all the client's jobs
  const appliesTo = (quote: Quote) => {
    if (quote.workOrderId) {
      const order = orderById.get(quote.workOrderId);
      return order ? workOrderNumber(order) : 'Work order';
    }
    if (quote.oneOff && quote.clientJobId) return `${jobName.get(quote.clientJobId) ?? 'Client Job'} · next work order`;
    return quote.clientJobId ? (jobName.get(quote.clientJobId) ?? 'Client Job') : 'All jobs';
  };

  const summary = [
    search && `“${search}”`,
    status && quoteStatusLabel(status as QuoteStatus),
    clientFilter && (clientNames.get(clientFilter) ?? 'Client'),
  ].filter((part): part is string => Boolean(part));

  const listFilter = (quote: Quote) =>
    matchesSearch(search, quoteNumber(quote), quote.name, clientName(quote), appliesTo(quote)) &&
    (!status || quote.status === status) &&
    (!clientFilter || quote.clientId === clientFilter);
  const empty = (
    <EmptyState icon={FileText} title="No quotes yet" message="A quote gives a client a discount or their own prices, for all their jobs, one Client Job or one work order." />
  );
  const noMatchMessage = 'No quotes match your search or filters.';
  const columns = tableColumns(clientName, appliesTo);

  return (
    <Page
      title="Quotes"
      icon={FileText}
      subtitle={!adding && <FilterSummary parts={summary} onOpen={() => setShowFilter(true)} onClear={filters.clear} />}
      actions={
        <>
          <IconButton icon={Plus} label="New quote" active={adding} onClick={() => setAdding(!adding)} />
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
          <p className="pb-3 text-lg font-bold text-white">New quote</p>
          <QuoteDetailsForm
            initial={{ name: '', clientId: '', clientJobId: null, workOrderId: null, oneOff: false, validUntil: null, discountPercent: null, fixedPrice: null, notes: '' }}
            submitLabel="Create quote"
            submitting={createQuote.isPending}
            onCancel={() => setAdding(false)}
            onSubmit={async (values) => {
              let created;
              try {
                created = await createQuote.mutateAsync({ ...values, prices: [] });
              } catch {
                return;
              }
              toast.success(`${quoteNumber(created)} created as a draft. Add its prices below.`);
              navigate(`/quotes/${created.id}`);
            }}
          />
        </Panel>
      )}

      {/* While adding, only the form is shown */}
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
              placeholder="Number, name, client or job…"
              value={search}
              onChange={(e) => filters.set('q', e.target.value)}
              autoFocus
            />
          </FilterField>
          <FilterField label="Status">
            <Select compact placeholder="All" options={QUOTE_STATUS_OPTIONS} value={status} onChange={(e) => filters.set('status', e.target.value)} />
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

      {!adding && view === 'table' && (
        <DataTable
          query={quotes}
          getKey={(quote) => quote.id}
          columns={table.visible(columns)}
          rowLink={(quote) => `/quotes/${quote.id}`}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
        />
      )}

      {!adding && view !== 'table' && (
        <DataList
          query={quotes}
          getKey={(quote) => quote.id}
          layout={view === 'tiles' ? 'tiles' : 'list'}
          filter={listFilter}
          empty={empty}
          noMatchMessage={noMatchMessage}
          renderItem={(quote) =>
            view === 'tiles' ? (
              <Tile
                to={`/quotes/${quote.id}`}
                title={quote.name}
                subtitle={`${quoteNumber(quote)} · ${clientName(quote)}`}
                avatar={<IconAvatar icon={FileText} />}
                badge={<QuoteBadges quote={quote} inline />}
              />
            ) : (
              <Card
                quote={quote}
                clientName={clientName(quote)}
                appliesTo={appliesTo(quote)}
                offer={offerText(quote)}
                valid={validText(quote)}
                expanded={expandedId === quote.id}
                onToggle={() => setExpandedId((current) => (current === quote.id ? null : quote.id))}
              />
            )
          }
        />
      )}
    </Page>
  );
}

// Table view (desktop only): a row opens the quote; the client is a link of its own
function tableColumns(clientName: (quote: Quote) => string, appliesTo: (quote: Quote) => string): TableColumn<Quote>[] {
  return [
    {
      key: 'name',
      header: 'Quote',
      sortValue: (quote) => quote.name,
      render: (quote) => <span className="font-medium text-white">{quote.name}</span>,
    },
    { key: 'number', header: 'Number', className: 'whitespace-nowrap', sortValue: (quote) => quoteNumber(quote), render: (quote) => quoteNumber(quote) },
    {
      key: 'client',
      header: 'Client',
      sortValue: (quote) => clientName(quote),
      render: (quote) => (
        <Link to={`/clients/${quote.clientId}`} className={`-mx-2 ${cellLinkClass}`}>
          {clientName(quote)}
        </Link>
      ),
    },
    { key: 'applies', header: 'Applies to', sortValue: (quote) => appliesTo(quote), render: (quote) => appliesTo(quote) },
    { key: 'offer', header: 'Offer', render: (quote) => offerText(quote) },
    {
      key: 'valid',
      header: 'Valid',
      className: 'whitespace-nowrap',
      sortValue: (quote) => quote.validUntil,
      render: (quote) => validText(quote),
    },
    { key: 'status', header: 'Status', sortValue: (quote) => quoteStatusLabel(quote.status), render: (quote) => <QuoteBadges quote={quote} inline /> },
  ];
}
