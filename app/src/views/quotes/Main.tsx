import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Plus, X } from 'lucide-react';
import type { Quote } from '../../types/quote_interface';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Badge } from '../../components/ui/Badge';
import { Field, Select } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { QUOTE_STATUS_OPTIONS, QUOTE_STATUS_TONES, isExpired, quoteNumber, quoteStatusLabel } from '../../functions/quote_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDueDate, workOrderNumber } from '../../functions/work_order_functions';
import { plural } from '../../functions/shared_functions';
import { quoteHooks } from '../../hooks/quoteHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { toast } from '../../stores/toastStore';
import { QuoteDetailsForm } from './Form';

// What a quote is for and offers, in one line: "Villa Sol · 10% off · 3 prices · until Fri, 30 Jun 2027"
function QuoteSummary({ quote, forText }: { quote: Quote; forText: string }) {
  const parts = [
    forText,
    quote.fixedPrice !== null ? `fixed ${formatEuro(quote.fixedPrice)}` : '',
    quote.discountPercent ? `${quote.discountPercent}% off` : '',
    quote.prices.length ? plural(quote.prices.length, 'price') : '',
    quote.validUntil ? `${isExpired(quote) ? 'expired' : 'until'} ${formatDueDate(quote.validUntil)}` : 'no expiry',
  ].filter(Boolean);
  return <span className="block truncate text-xs text-muted-300">{parts.join(' · ')}</span>;
}

// Billing → Quotes (Phase 8e): every quote, newest first, filtered by status
export default function Main() {
  const navigate = useNavigate();
  const quotes = quoteHooks.useList();
  const createQuote = quoteHooks.useCreate();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState('');

  const clientName = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const jobName = useMemo(() => new Map(jobs.map((job) => [job.id, job.name])), [jobs]);
  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);

  const forText = (quote: Quote) => {
    const client = clientName.get(quote.clientId) ?? 'Deleted client';
    if (quote.workOrderId) {
      const order = orderById.get(quote.workOrderId);
      return `${client} · ${order ? workOrderNumber(order) : 'work order'}`;
    }
    if (quote.oneOff && quote.clientJobId) return `${client} · ${jobName.get(quote.clientJobId) ?? 'Client Job'} · next work order`;
    return quote.clientJobId ? `${client} · ${jobName.get(quote.clientJobId) ?? 'Client Job'}` : `${client} · all jobs`;
  };

  const shown = (quotes.data ?? []).filter((quote) => !status || quote.status === status);

  return (
    <Page title="Quotes" icon={FileText} actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'New quote'} active={adding} onClick={() => setAdding(!adding)} />}>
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

      {!adding && (
        <Panel>
          <Field label="Status">
            <Select placeholder="All" options={QUOTE_STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
          </Field>
        </Panel>
      )}

      {quotes.isLoading && <LoadingState />}
      {quotes.error && <ErrorState message={quotes.error.message} onRetry={() => quotes.refetch()} />}
      {quotes.data?.length === 0 && !adding && (
        <EmptyState icon={FileText} title="No quotes yet" message="A quote gives a client a discount or their own prices, for all their jobs, one Client Job or one work order." />
      )}
      {quotes.data && quotes.data.length > 0 && shown.length === 0 && <p className="text-muted-300">No quotes with this status.</p>}

      {!adding &&
        shown.map((quote) => (
          <Panel key={quote.id}>
            <Link to={`/quotes/${quote.id}`} className="flex items-center gap-2 hover:text-accent-300">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-white">
                  {quoteNumber(quote)} · {quote.name}
                </span>
                <QuoteSummary quote={quote} forText={forText(quote)} />
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <Badge tone={QUOTE_STATUS_TONES[quote.status]}>{quoteStatusLabel(quote.status)}</Badge>
                {quote.status === 'accepted' && isExpired(quote) && <Badge tone="warning">Expired</Badge>}
              </span>
            </Link>
          </Panel>
        ))}
    </Page>
  );
}
