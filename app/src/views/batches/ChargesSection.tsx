import { AlertTriangle } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { CatalogItem } from '../../types/item_interface';
import type { Service } from '../../types/service_interface';
import type { Quote } from '../../types/quote_interface';
import { fixedPriceQuote, quoteNumber } from '../../functions/quote_functions';
import { Section } from '../../components/ui/Card';
import { formatEuro, pricingUnitLabel } from '../../functions/catalog_functions';
import { PRICE_SOURCE_LABELS, batchCharges, chargesTotal } from '../../functions/pricing_functions';
import { plural } from '../../functions/shared_functions';

interface ChargesSectionProps {
  batch: Batch;
  itemById: Map<string, CatalogItem>;
  serviceById: Map<string, Service>;
  quotes: Quote[]; // The work order's applying quotes, nearest first
}

// Price preview (Phase 8c): what this batch would be charged with the catalogue prices and the applying quotes (8f),
// without IVA. Each charge says
// where its price came from; anything that can't be priced yet is flagged with why.
export function ChargesSection({ batch, itemById, serviceById, quotes }: ChargesSectionProps) {
  const charges = batchCharges(batch, itemById, serviceById, quotes);
  if (charges.length === 0) return null;
  const { net, unpriced } = chargesTotal(charges);
  const fixed = fixedPriceQuote(quotes);

  return (
    <Section title="Charges (preview)">
      {charges.map((charge) => (
        <div key={charge.key} className="border-l-2 border-accent-400 pl-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 truncate">
              <span className="font-bold">{charge.service}</span> <span className="text-muted-300">· {charge.detail}</span>
            </p>
            <span className={`shrink-0 font-bold ${charge.total === null ? 'text-warning-300' : ''}`}>{charge.total === null ? '—' : formatEuro(charge.total)}</span>
          </div>
          <p className="text-xs text-muted-300">
            {charge.source === 'free' ? (
              'Free'
            ) : (
              <>
                {charge.quantity ?? '?'} × {charge.price === null ? '?' : formatEuro(charge.price)} {pricingUnitLabel(charge.unit).toLowerCase()}
                {charge.price !== null && <span className={charge.source === 'service' ? 'italic text-accent-300' : ''}> ({charge.priceNote ?? PRICE_SOURCE_LABELS[charge.source]})</span>}
              </>
            )}
          </p>
          {charge.issue && (
            <p className="flex items-center gap-1 text-xs text-warning-300">
              <AlertTriangle className="h-3 w-3 shrink-0" /> {charge.issue}
            </p>
          )}
          {charge.note && <p className="text-xs italic text-muted-300">{charge.note}</p>}
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-2 border-t border-accent-500/30 pt-2">
        <span className="text-muted-300">Batch total (without IVA)</span>
        <span className="text-lg font-bold text-white">{formatEuro(net)}</span>
      </div>
      {unpriced > 0 && (
        <p className="flex items-center gap-1 text-xs text-warning-300">
          <AlertTriangle className="h-3 w-3 shrink-0" /> {plural(unpriced, 'charge')} not included yet: see above
        </p>
      )}
      {fixed ? (
        <p className="text-xs text-accent-300">
          {quoteNumber(fixed)} gives this work order a fixed price: its charges will be one “As quoted” line. This preview is for comparison.
        </p>
      ) : (
        <p className="text-xs text-muted-300">{quotes.length ? `From the catalogue prices and ${quotes.map(quoteNumber).join(', ')}.` : 'From the catalogue prices (no quote applies).'} The work order's Charges section has the lines it will charge.</p>
      )}
    </Section>
  );
}
