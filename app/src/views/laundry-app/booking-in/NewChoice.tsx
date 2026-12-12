import { useParams } from 'react-router-dom';
import { Copy, FilePlus, FileText, PackageOpen } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { quoteHooks } from '../../../hooks/quoteHooks';
import { quoteNumber, startableQuotes } from '../../../functions/quote_functions';
import { plural } from '../../../functions/shared_functions';
import { isCloneable } from '../../../functions/work_order_functions';
import { JobHeader } from './Parts';

// Booking In → New Order, step 3 (Feature Phase 9, James 2026-12-04): a new work order, or a clone of one of this
// job's finished work orders (Ready, Out for delivery, Collected, Delivered; CloneList.tsx). Clone is greyed out
// when the job has none yet.
// From a quote (James, 2026-12-11; QuoteList.tsx): only shown when the client has a quote this job's order can start
// from (Accepted, not expired), as in the admin New Work Order form's "Start from".
export default function NewOrderChoice() {
  const { staffId, clientId, jobId } = useParams<{ staffId: string; clientId: string; jobId: string }>();
  const base = `/laundry-app/${staffId}/booking-in/new/${clientId}`;
  const { data: client } = clientHooks.useOne(clientId);
  const { data: job } = clientJobHooks.useOne(jobId);
  const { data: earlier, isLoading } = workOrderHooks.useForClientJob(jobId);
  const count = (earlier ?? []).filter(isCloneable).length;
  const { data: clientQuotes } = quoteHooks.useForClient(clientId);
  const quotes = clientId && jobId ? startableQuotes(clientQuotes ?? [], clientId, jobId) : [];

  return (
    <AppPage title="New Order" icon={PackageOpen} subtitle={<p className="truncate text-xs font-medium text-accent-300">Step 3 · New, clone or quote</p>} back={base}>
      {job && <JobHeader job={job} clientName={client?.name} />}
      <TouchGrid>
        <TouchCard to={`${base}/${jobId}/order`} title="New work order" subtitle="Start a fresh order" icon={FilePlus} />
        <TouchCard
          to={`${base}/${jobId}/clone`}
          title="Clone a work order"
          subtitle={isLoading ? 'Looking for earlier orders…' : count ? `Copy one of ${plural(count, 'finished order')}` : 'No finished work orders for this job yet'}
          icon={Copy}
          disabled={isLoading || count === 0}
        />
        {quotes.length > 0 && (
          <TouchCard
            to={`${base}/${jobId}/quote`}
            title="From a quote"
            subtitle={quotes.length === 1 ? `Start from ${quoteNumber(quotes[0])} · ${quotes[0].name}` : `Choose one of ${quotes.length} quotes`}
            icon={FileText}
          />
        )}
      </TouchGrid>
    </AppPage>
  );
}
