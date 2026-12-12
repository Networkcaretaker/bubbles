import { useParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { AppPage, TileGrid } from '../../../components/apps/Touch';
import { Tile } from '../../../components/ui/Card';
import { Badge, IconAvatar } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { quoteHooks } from '../../../hooks/quoteHooks';
import { formatEuro } from '../../../functions/catalog_functions';
import { formatDay, plural } from '../../../functions/shared_functions';
import { expectedFromQuote, quoteNumber, quoteOffer, quoteScope, startableQuotes } from '../../../functions/quote_functions';
import type { Quote } from '../../../types/quote_interface';
import { JobHeader } from './Parts';

// Booking In → New Order → From a quote (James, 2026-12-11): the quotes this job's next order can start from, as in
// the admin New Work Order form's "Start from" (Accepted, not expired, for the client, this job, or one-off for its
// next order), newest first. Choosing one opens the New Order wizard (?quote={id}); creating the order then copies the
// quote's expected items and links a one-off quote to it (work_order_service).
export default function QuoteList() {
  const { staffId, clientId, jobId } = useParams<{ staffId: string; clientId: string; jobId: string }>();
  const base = `/laundry-app/${staffId}/booking-in/new/${clientId}/${jobId}`;
  const { data: client } = clientHooks.useOne(clientId);
  const { data: job } = clientJobHooks.useOne(jobId);
  const { data: quotes, isLoading, error, refetch } = quoteHooks.useForClient(clientId);
  const shown = clientId && jobId ? startableQuotes(quotes ?? [], clientId, jobId) : [];

  return (
    <AppPage title="From a quote" icon={FileText} subtitle={<p className="truncate text-xs font-medium text-accent-300">Choose the quote</p>} back={base}>
      {job && <JobHeader job={job} clientName={client?.name} />}
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={FileText} title="No quotes to start from" message="A quote can start a work order once it’s Accepted and while it hasn’t expired." />
      ) : (
        <TileGrid>
          {shown.map((quote) => (
            <Tile
              key={quote.id}
              to={`${base}/order?quote=${quote.id}`}
              title={`${quoteNumber(quote)} · ${quote.name}`}
              subtitle={quoteDetail(quote)}
              avatar={<IconAvatar icon={FileText} />}
              badge={<Badge tone={quote.oneOff ? 'warning' : 'success'}>{SCOPE_LABEL[quoteScope(quote)]}</Badge>}
            />
          ))}
        </TileGrid>
      )}
    </AppPage>
  );
}

const SCOPE_LABEL = { client: 'All jobs', job: 'This job', next: 'One-off', order: 'One-off' } as const;

// "10% off · 3 prices · 2 expected items · until 30 Jun 2027"
function quoteDetail(quote: Quote) {
  const expected = expectedFromQuote(quote).length;
  return [quoteOffer(quote, formatEuro), expected ? plural(expected, 'expected item') : '', quote.validUntil ? `until ${formatDay(quote.validUntil)}` : '']
    .filter(Boolean)
    .join(' · ');
}
