import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, FileText, Pencil, RefreshCw, X } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { ChargeLine, WorkOrder } from '../../types/work_order_interface';
import type { Quote } from '../../types/quote_interface';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { formatEuro, pricingUnitLabel } from '../../functions/catalog_functions';
import { chargeDifferences, chargeTotals, isPriced, lineAmount, suggestCharges, toChargeLine, updateFromBatches } from '../../functions/charge_functions';
import type { SuggestedLine } from '../../functions/charge_functions';
import { IVA_RATE } from '../../functions/pricing_functions';
import { formatDate } from '../../functions/shared_functions';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { quoteHooks } from '../../hooks/quoteHooks';
import { fixedPriceQuote, quoteNumber, quoteOffer } from '../../functions/quote_functions';
import { toast } from '../../stores/toastStore';
import { ChargesForm } from './ChargesForm';
import { deliveryZoneHooks, tripHooks } from '../../hooks/deliveryHooks';
import { tripCharges } from '../../functions/trip_functions';

type Mode = 'confirm' | 'edit' | 'update' | null;

// Net / IVA / total
function Totals({ net, iva, total, label = 'Total' }: { net: number; iva: number; total: number; label?: string }) {
  return (
    <div className="space-y-0.5 border-t border-accent-500/30 pt-2 text-sm">
      <p className="flex justify-between gap-2">
        <span className="text-muted-300">Without IVA</span> <span className="font-bold">{formatEuro(net)}</span>
      </p>
      <p className="flex justify-between gap-2">
        <span className="text-muted-300">IVA {Math.round(IVA_RATE * 100)}%</span> <span>{formatEuro(iva)}</span>
      </p>
      <p className="flex justify-between gap-2">
        <span className="text-muted-300">{label}</span> <span className="text-base font-bold text-white">{formatEuro(total)}</span>
      </p>
    </div>
  );
}

const quantityText = (line: { quantity: number | null; unit: ChargeLine['unit'] }) =>
  line.unit === 'fixed' ? '' : `${line.quantity ?? '?'} ${pricingUnitLabel(line.unit).toLowerCase().replace(/^per /, '× ')}`;

// The quotes pricing this work order (Phase 8f), nearest first
function AppliedQuotes({ quotes }: { quotes: Quote[] }) {
  if (quotes.length === 0) return null;
  const fixed = fixedPriceQuote(quotes);
  return (
    <div className="space-y-0.5 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2 text-sm">
      <p className="flex items-center gap-1 text-muted-300">
        <FileText className="h-4 w-4 shrink-0" /> {quotes.length === 1 ? 'Priced with this quote:' : 'Priced with these quotes (first one wins):'}
      </p>
      {quotes.map((quote) => (
        <p key={quote.id} className="truncate">
          <Link to={`/quotes/${quote.id}`} className="font-bold hover:text-accent-300">
            {quoteNumber(quote)} · {quote.name}
          </Link>
          <span className="text-xs text-muted-300">
            {' '}
            · {quote.workOrderId ? 'this work order' : quote.clientJobId ? 'this Client Job' : 'all the client’s jobs'}
            {quoteOffer(quote, formatEuro) ? ` · ${quoteOffer(quote, formatEuro)}` : ''}
          </span>
        </p>
      ))}
      {fixed && <p className="text-xs text-accent-300">Fixed price: the charges are one “As quoted” line.</p>}
    </div>
  );
}

// The work order's charge lines (Phase 8d). Until confirmed: the batches' charges grouped by service + item, as a
// suggestion. "Review and confirm" stores them with their prices (every line must be priced). Afterwards the stored
// lines are shown, with a warning when the batches have changed and "Update from batches".
export default function ChargesSection({ order, batches }: { order: WorkOrder; batches: Batch[] }) {
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const saveCharges = workOrderHooks.useSaveCharges();
  const [mode, setMode] = useState<Mode>(null);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const quotes = quoteHooks.useApplying(order);
  // The batches' lines, then a line per collection / delivery trip at its zone's price (9b)
  const { data: trips = [] } = tripHooks.useForWorkOrder(order.id);
  const { data: zones = [] } = deliveryZoneHooks.useList();
  const suggested = useMemo(
    () => [...suggestCharges(batches, itemById, serviceById, quotes), ...tripCharges(trips, new Map(zones.map((zone) => [zone.id, zone])))],
    [batches, itemById, serviceById, quotes, trips, zones],
  );
  const stored = order.charges ?? [];
  const confirmed = Boolean(order.chargesConfirmed);
  const differences = confirmed ? chargeDifferences(stored, suggested) : [];

  if (!confirmed && suggested.length === 0 && mode === null) return null;

  const save = async (lines: ChargeLine[], message: string) => {
    try {
      await saveCharges.mutateAsync({ id: order.id, lines });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setMode(null);
  };

  // The form's starting lines for each mode
  const formStart = (): { lines: ChargeLine[]; suggestions: SuggestedLine[] } => {
    if (mode === 'edit') return { lines: stored, suggestions: [] };
    if (mode === 'update') {
      const { lines, unpriced } = updateFromBatches(stored, suggested, () => crypto.randomUUID());
      return { lines, suggestions: unpriced };
    }
    // Confirm: priced suggestions as lines, the rest to price
    return {
      lines: suggested.filter(isPriced).map((line) => toChargeLine(line, crypto.randomUUID())),
      suggestions: suggested.filter((line) => !isPriced(line)),
    };
  };

  const actions = mode ? (
    <IconButton icon={X} label="Cancel" active onClick={() => setMode(null)} />
  ) : confirmed && !order.invoiceId ? (
    <IconButton icon={Pencil} label="Edit charges" onClick={() => setMode('edit')} />
  ) : undefined;

  if (mode) {
    const start = formStart();
    return (
      <Section title="Charges" actions={actions}>
        <ChargesForm
          key={mode}
          title={mode === 'confirm' ? 'Review and confirm the charges' : mode === 'update' ? 'Update from the batches and trips' : 'Edit the charges'}
          lines={start.lines}
          suggestions={start.suggestions}
          services={services}
          submitLabel={mode === 'confirm' ? 'Confirm charges' : 'Save charges'}
          submitting={saveCharges.isPending}
          onSubmit={(lines) => save(lines, mode === 'confirm' ? 'Charges confirmed' : 'Charges saved')}
          onCancel={() => setMode(null)}
        />
      </Section>
    );
  }

  // Not confirmed yet: the suggestion from the batches
  if (!confirmed) {
    const priced = suggested.filter(isPriced);
    const unpriced = suggested.length - priced.length;
    const totals = chargeTotals(priced.map((line) => ({ amount: lineAmount(line.quantity, line.unitPrice), ivaRate: IVA_RATE })));
    return (
      <Section title="Charges">
        <AppliedQuotes quotes={quotes} />
        <p className="text-muted-300">Not confirmed yet. Suggested from the batches, grouped by service and item, and the collection and delivery trips:</p>
        {suggested.map((line) => (
          <div key={line.key} className="flex items-baseline justify-between gap-2 border-l-2 border-accent-400 pl-3">
            <span className="min-w-0">
              <span className="block truncate font-bold">{line.description}</span>
              <span className="block text-xs text-muted-300">
                {quantityText(line)}
                {line.unitPrice !== null && ` @ ${formatEuro(line.unitPrice)}`}
                {line.priceNote && <span className="text-accent-300"> · {line.priceNote}</span>}
              </span>
              {!isPriced(line) && (
                <span className="flex items-center gap-1 text-xs text-warning-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" /> {line.issue ?? 'Not priced'}
                </span>
              )}
            </span>
            <span className={`shrink-0 font-bold ${isPriced(line) ? '' : 'text-warning-300'}`}>{isPriced(line) ? formatEuro(lineAmount(line.quantity, line.unitPrice)) : '—'}</span>
          </div>
        ))}
        <Totals {...totals} label={unpriced ? 'Total so far' : 'Total'} />
        {unpriced > 0 && <p className="text-xs text-warning-300">{unpriced} not priced yet: price them when confirming, or fix the batch or catalogue first.</p>}
        <Button icon={CheckCircle2} onClick={() => setMode('confirm')}>
          Review and confirm charges
        </Button>
      </Section>
    );
  }

  // Confirmed: the stored lines
  const totals = chargeTotals(stored);
  return (
    <Section title={`Charges (${stored.length})`} actions={actions}>
      <AppliedQuotes quotes={quotes} />
      {stored.map((line) => (
        <div key={line.id} className="flex items-baseline justify-between gap-2 border-l-2 border-accent-400 pl-3">
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1">
              <span className="truncate font-bold">{line.description}</span>
              {line.key === null && <Badge tone="muted">Manual</Badge>}
              {line.changedBy && <Badge tone="warning">Changed by hand</Badge>}
            </span>
            <span className="block text-xs text-muted-300">
              {quantityText(line)} @ {formatEuro(line.unitPrice)}
              {line.priceNote && <span className="text-accent-300"> · {line.priceNote}</span>}
              {line.changedBy && ` · ${line.changedBy.name}, ${formatDate(line.changedBy.at)}`}
            </span>
          </span>
          <span className="shrink-0 font-bold">{formatEuro(line.amount)}</span>
        </div>
      ))}
      {stored.length === 0 && <p className="text-muted-300">No charge lines.</p>}
      <Totals {...totals} />
      {order.chargesConfirmed && (
        <p className="text-xs text-muted-300">
          Confirmed by {order.chargesConfirmed.name}, {formatDate(order.chargesConfirmed.at)}. Prices are kept as they are if the catalogue changes.
        </p>
      )}
      {/* Invoiced (Phase 10a): locked, so no update offered */}
      {differences.length > 0 && !order.invoiceId && (
        <div className="space-y-1 rounded-lg border border-warning-400/60 p-2">
          <p className="flex items-center gap-1 text-sm text-warning-300">
            <AlertTriangle className="h-4 w-4 shrink-0" /> The batches, trips or prices have changed since the charges were confirmed:
          </p>
          <ul className="list-disc pl-6 text-xs text-accent-100">
            {differences.map((difference) => (
              <li key={difference}>{difference}</li>
            ))}
          </ul>
          <Button variant="secondary" icon={RefreshCw} onClick={() => setMode('update')}>
            Update from batches and trips
          </Button>
          <p className="text-xs text-muted-300">Manual lines and lines changed by hand are kept.</p>
        </div>
      )}
    </Section>
  );
}
