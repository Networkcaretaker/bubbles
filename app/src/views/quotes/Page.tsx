import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardList, FileText, Trash2 } from 'lucide-react';
import type { Quote, QuoteStatus } from '../../types/quote_interface';
import { Page as BasePage } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { QUOTE_STATUS_TONES, isExpired, quoteApplies, quoteNumber, quoteScope, quoteStatusLabel } from '../../functions/quote_functions';
import { chargedLabel, formatEuro, itemSizeLabel } from '../../functions/catalog_functions';
import { formatDueDate, workOrderNumber } from '../../functions/work_order_functions';
import { quoteHooks } from '../../hooks/quoteHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { QuoteDetailsForm, QuotePricesForm } from './Form';
import type { QuoteDetailsValues } from './Form';

type EditingSection = 'details' | 'prices';

// The next steps from each status
const NEXT_STEPS: Record<QuoteStatus, { status: QuoteStatus; label: string; variant: 'primary' | 'secondary' }[]> = {
  draft: [{ status: 'sent', label: 'Mark as sent', variant: 'primary' }],
  sent: [
    { status: 'accepted', label: 'Accepted', variant: 'primary' },
    { status: 'declined', label: 'Declined', variant: 'secondary' },
    { status: 'draft', label: 'Back to draft', variant: 'secondary' },
  ],
  accepted: [{ status: 'draft', label: 'Back to draft (stops it applying)', variant: 'secondary' }],
  declined: [{ status: 'draft', label: 'Back to draft', variant: 'secondary' }],
};

const valuesOf = (quote: Quote): QuoteDetailsValues => ({
  name: quote.name,
  clientId: quote.clientId,
  clientJobId: quote.clientJobId,
  workOrderId: quote.workOrderId,
  oneOff: quote.oneOff ?? false,
  validUntil: quote.validUntil,
  discountPercent: quote.discountPercent,
  fixedPrice: quote.fixedPrice,
  notes: quote.notes,
});

// One quote: what it's for, its status, discount, specific prices and fixed price (Phase 8e)
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const quoteQuery = quoteHooks.useOne(id);
  const quote = quoteQuery.data;
  const update = quoteHooks.useUpdate();
  const setStatus = quoteHooks.useSetStatus();
  const remove = quoteHooks.useRemove();
  const { data: client } = clientHooks.useOne(quote?.clientId);
  const { data: job } = clientJobHooks.useOne(quote?.clientJobId ?? undefined);
  const { data: order } = workOrderHooks.useOne(quote?.workOrderId ?? undefined);
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const backButton = <IconButton icon={ArrowLeft} label="Back to quotes" onClick={() => navigate('/quotes')} />;

  if (quoteQuery.isLoading) {
    return (
      <BasePage title="Quote" icon={FileText} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (quoteQuery.error || !quote) {
    return (
      <BasePage title="Quote" icon={FileText} actions={backButton}>
        <ErrorState message={quoteQuery.error?.message ?? 'Quote not found.'} onRetry={() => quoteQuery.refetch()} />
      </BasePage>
    );
  }

  const save = async (values: QuoteDetailsValues & Pick<Quote, 'prices'>, message: string) => {
    try {
      await update.mutateAsync({ id: quote.id, values });
    } catch {
      return;
    }
    toast.success(message);
    setEditing(null);
  };

  const changeStatus = async (status: QuoteStatus) => {
    try {
      await setStatus.mutateAsync({ id: quote.id, status });
    } catch {
      return;
    }
    toast.success(`${quoteNumber(quote)}: ${quoteStatusLabel(status)}`);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({ title: `Delete ${quoteNumber(quote)}?`, message: 'This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(quote.id);
    } catch {
      return;
    }
    toast.success(`${quoteNumber(quote)} deleted`);
    navigate('/quotes');
  };

  const scope = quoteScope(quote);
  const expired = isExpired(quote);

  return (
    <BasePage
      title={`${quoteNumber(quote)} · ${quote.name}`}
      icon={FileText}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete quote" onClick={handleDelete} disabled={remove.isPending} />
          {backButton}
        </>
      }
    >
      {/* Status and whether it's used for prices */}
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={QUOTE_STATUS_TONES[quote.status]}>{quoteStatusLabel(quote.status)}</Badge>
          {expired && <Badge tone="warning">Expired</Badge>}
          <span className="text-sm text-accent-200">
            {quoteApplies(quote) ? 'Used for prices' : quote.status === 'accepted' ? 'Not used: expired' : 'Not used for prices until accepted'}
          </span>
        </div>
        <p className="pt-1 text-xs text-muted-300">
          {[quote.sentAt ? `Sent ${formatDueDate(quote.sentAt)}` : '', quote.decidedAt ? `${quoteStatusLabel(quote.status)} ${formatDueDate(quote.decidedAt)}` : ''].filter(Boolean).join(' · ')}
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          {NEXT_STEPS[quote.status].map((step) => (
            <Button key={step.status} variant={step.variant} onClick={() => changeStatus(step.status)} loading={setStatus.isPending}>
              {step.label}
            </Button>
          ))}
          {/* Start a work order from it (8g): fills in the client, the Client Job and the expected items */}
          {quoteApplies(quote) && !quote.workOrderId && (
            <Button

              icon={ClipboardList}
              onClick={() => navigate(`/work-orders?${new URLSearchParams({ new: '1', clientId: quote.clientId, clientJobId: quote.clientJobId ?? '', quoteId: quote.id })}`)}
            >
              Start work order
            </Button>
          )}
        </div>
      </Panel>

      {/* What it's for and its terms */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <QuoteDetailsForm initial={valuesOf(quote)} lockClient submitting={update.isPending} onCancel={() => setEditing(null)} onSubmit={(values) => save({ ...values, prices: quote.prices }, 'Details saved')} />
        ) : (
          <>
            <p>
              <span className="text-muted-300">For:</span>{' '}
              <Link to={`/clients/${quote.clientId}`} className="font-bold hover:text-accent-300">
                {client?.name ?? 'Client'}
              </Link>
              {scope === 'client' && <span className="text-muted-300"> · all jobs</span>}
              {scope === 'next' && <span className="text-muted-300"> · the next work order started from it (one-off)</span>}
              {job && (
                <>
                  {' · '}
                  <Link to={`/client-jobs/${job.id}`} className="font-bold hover:text-accent-300">
                    {job.name}
                  </Link>
                </>
              )}
              {order && (
                <>
                  {' · '}
                  <Link to={`/work-orders/${order.id}`} className="font-bold hover:text-accent-300">
                    {workOrderNumber(order)}
                  </Link>
                </>
              )}
            </p>
            <p>
              <span className="text-muted-300">Valid until:</span> {quote.validUntil ? formatDueDate(quote.validUntil) : <NotSet>No expiry</NotSet>}
            </p>
            <p>
              <span className="text-muted-300">Discount:</span> {quote.discountPercent ? `${quote.discountPercent}% off the catalogue for anything not priced below` : <NotSet>None</NotSet>}
            </p>
            {(scope === 'order' || scope === 'next') && (
              <p>
                <span className="text-muted-300">Fixed price:</span>{' '}
                {quote.fixedPrice !== null ? <span className="font-bold">{formatEuro(quote.fixedPrice)} for the whole order (without IVA)</span> : <NotSet>None</NotSet>}
              </p>
            )}
            {quote.notes && <p className="whitespace-pre-line">{quote.notes}</p>}
          </>
        )}
      </Section>

      {/* Specific prices */}
      <Section title={`Prices${quote.prices.length ? ` (${quote.prices.length})` : ''}`} actions={editButton('prices', 'Edit prices')}>
        {editing === 'prices' ? (
          <QuotePricesForm
            initial={quote.prices}
            items={items}
            services={services}
            submitting={update.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={(prices) => save({ ...valuesOf(quote), prices }, 'Prices saved')}
          />
        ) : quote.prices.length === 0 ? (
          <p className="text-muted-300">No specific prices.{quote.discountPercent ? ' The discount applies to everything.' : ''}</p>
        ) : (
          quote.prices.map((price) => {
            const item = price.itemId ? itemById.get(price.itemId) : undefined;
            const what = price.itemId ? `${price.size ? `${itemSizeLabel(price.size)} ` : ''}${item?.name ?? 'Deleted item'}` : 'any item';
            return (
              <div key={`${price.serviceId}|${price.itemId}|${price.size}|${price.unit}`} className="flex items-baseline justify-between gap-2 border-l-2 border-accent-400 pl-3">
                <span className="min-w-0">
                  <span className="block truncate font-bold">{serviceById.get(price.serviceId)?.name ?? 'Deleted service'}</span>
                  <span className="block truncate text-xs text-muted-300">
                    {what} · {chargedLabel(price.unit)}
                    {price.expectedQuantity ? ` · expect ${price.expectedQuantity}` : ''}
                  </span>
                </span>
                <span className="shrink-0 font-bold">{formatEuro(price.price)}</span>
              </div>
            );
          })
        )}
      </Section>

      <RecordSection timestamp={quote.timestamp} createdBy={quote.createdBy} updatedBy={quote.updatedBy} />
    </BasePage>
  );
}
