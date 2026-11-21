import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { Service } from '../../types/service_interface';
import type { ChargeLine } from '../../types/work_order_interface';
import type { PricingUnit } from '../../types/shared_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { PRICING_UNIT_OPTIONS, formatEuro, pricingUnitLabel, toPrice } from '../../functions/catalog_functions';
import { chargeTotals, lineAmount } from '../../functions/charge_functions';
import type { SuggestedLine } from '../../functions/charge_functions';
import { IVA_RATE } from '../../functions/pricing_functions';
import { toPositiveNumber } from '../../functions/shared_functions';

// One row being reviewed: a stored or suggested line (quantity / price as typed), or a new manual line
interface Row {
  id: string;
  key: string | null;
  serviceId: string | null;
  itemId: string | null;
  size: ChargeLine['size'];
  description: string;
  unit: PricingUnit;
  quantity: string;
  unitPrice: string;
  original: { quantity: number | null; unitPrice: number | null }; // As suggested / stored, to tell what was changed by hand
  source: ChargeLine['source'] | null;
  batchIds: string[];
  quoteId?: string | null;
  priceNote?: string | null;
  changedBy: ChargeLine['changedBy'];
  issue?: string; // Why the suggestion couldn't be priced
  manual: boolean;
}

const text = (value: number | null) => (value === null ? '' : String(value));
const newId = () => crypto.randomUUID();

const rowFromLine = (line: ChargeLine): Row => ({
  ...line,
  quantity: text(line.quantity),
  unitPrice: text(line.unitPrice),
  original: { quantity: line.quantity, unitPrice: line.unitPrice },
  changedBy: line.changedBy ?? null,
  manual: line.key === null,
});

const rowFromSuggestion = (line: SuggestedLine): Row => ({
  id: newId(),
  key: line.key,
  serviceId: line.serviceId,
  itemId: line.itemId,
  size: line.size,
  description: line.description,
  unit: line.unit,
  quantity: text(line.quantity),
  unitPrice: text(line.unitPrice),
  original: { quantity: line.quantity, unitPrice: line.unitPrice },
  source: line.source,
  batchIds: line.batchIds,
  quoteId: line.quoteId ?? null,
  priceNote: line.priceNote ?? null,
  changedBy: null,
  issue: line.quantity === null || line.unitPrice === null ? (line.issue ?? 'Not priced') : undefined,
  manual: false,
});

// Units a manual line can use
const MANUAL_UNITS = PRICING_UNIT_OPTIONS.filter((option) => !['free', 'per_quote'].includes(option.value));

interface ChargesFormProps {
  title: string;
  lines: ChargeLine[]; // Stored (or already priced) lines
  suggestions: SuggestedLine[]; // Suggested lines to price and add
  services: Service[];
  submitLabel: string;
  submitting: boolean;
  onSubmit: (lines: ChargeLine[]) => Promise<void>;
  onCancel: () => void;
}

// Review the charge lines before storing them (Phase 8d): change a quantity or price (marked "changed by hand"), type
// the price of anything that couldn't be priced, add manual lines. Every line must be priced before saving.
export function ChargesForm({ title, lines: initialLines, suggestions, services, submitLabel, submitting, onSubmit, onCancel }: ChargesFormProps) {
  const [rows, setRows] = useState<Row[]>(() => [...initialLines.map(rowFromLine), ...suggestions.map(rowFromSuggestion)]);
  const [error, setError] = useState<string>();

  const update = (id: string, changes: Partial<Row>) => setRows((current) => current.map((row) => (row.id === id ? { ...row, ...changes } : row)));

  const addManual = () =>
    setRows((current) => [
      ...current,
      { id: newId(), key: null, serviceId: null, itemId: null, size: null, description: '', unit: 'fixed', quantity: '1', unitPrice: '', original: { quantity: null, unitPrice: null }, source: 'manual', batchIds: [], changedBy: null, manual: true },
    ]);

  // The rows as charge lines, or why they can't be saved
  const toLines = (): ChargeLine[] | string => {
    const lines: ChargeLine[] = [];
    for (const row of rows) {
      const description = row.description.trim();
      const quantity = toPositiveNumber(row.quantity);
      const unitPrice = toPrice(row.unitPrice);
      if (!description) return 'Give every manual line a description';
      if (quantity === null) return `${description}: enter a quantity above 0`;
      if (unitPrice === null) return `${description}: enter a price (0 or more)`;
      const changed = !row.manual && (quantity !== row.original.quantity || unitPrice !== row.original.unitPrice);
      lines.push({
        id: row.id,
        key: row.key,
        serviceId: row.serviceId,
        itemId: row.itemId,
        size: row.size,
        description,
        unit: row.unit,
        quantity,
        unitPrice,
        ivaRate: IVA_RATE,
        amount: lineAmount(quantity, unitPrice),
        source: row.manual ? 'manual' : changed ? 'hand' : (row.source ?? 'hand'),
        batchIds: row.batchIds,
        // A price typed by hand no longer comes from the quote
        ...(unitPrice === row.original.unitPrice ? { quoteId: row.quoteId ?? null, priceNote: row.priceNote ?? null } : { quoteId: null, priceNote: null }),
        // Changed now: stamped with who and when when saved; else as it was
        changedBy: changed ? { uid: '', name: '', at: '' } : row.changedBy,
      });
    }
    return lines;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = toLines();
    if (typeof result === 'string') return setError(result);
    setError(undefined);
    await onSubmit(result);
  };

  const preview = toLines();
  const totals = typeof preview === 'string' ? null : chargeTotals(preview);
  const unpriced = rows.filter((row) => toPrice(row.unitPrice) === null || toPositiveNumber(row.quantity) === null).length;
  const serviceOptions = services.filter((service) => service.status !== 'inactive').map((service) => ({ value: service.id, label: service.name }));

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-lg font-bold text-white">{title}</p>
      <p className="text-xs text-muted-300">Change a quantity or price if this order is different; it's marked as changed by hand. Prices are without IVA.</p>
      {rows.map((row) => {
        const quantity = toPositiveNumber(row.quantity);
        const price = toPrice(row.unitPrice);
        return (
          <div key={row.id} className={`space-y-2 rounded-lg border p-2 ${row.issue && (quantity === null || price === null) ? 'border-warning-400/60 bg-warning-900/10' : 'border-accent-500/30 bg-brand-900/30'}`}>
            {row.manual ? (
              <div className="flex items-end gap-2">
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <Field label="Description">
                    <Input value={row.description} onChange={(e) => update(row.id, { description: e.target.value })} placeholder="e.g. Repair to boat cover" />
                  </Field>
                  <Field label="Service (optional)">
                    <Select
                      placeholder="None"
                      options={serviceOptions}
                      value={row.serviceId ?? ''}
                      onChange={(e) => {
                        const service = services.find((s) => s.id === e.target.value);
                        update(row.id, { serviceId: e.target.value || null, description: row.description || service?.name || '' });
                      }}
                    />
                  </Field>
                </div>
                <IconButton icon={Trash2} label="Remove line" onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))} />
              </div>
            ) : (
              <p className="font-bold">
                {row.description}
                {row.priceNote && price === row.original.unitPrice && <span className="text-xs font-normal text-accent-300"> · {row.priceNote}</span>}
              </p>
            )}
            {row.issue && (quantity === null || price === null) && (
              <p className="flex items-center gap-1 text-xs text-warning-300">
                <AlertTriangle className="h-3 w-3 shrink-0" /> {row.issue}: enter it here, or fix the batch or the catalogue
              </p>
            )}
            <FieldRow>
              <div className="grid grid-cols-2 gap-2">
                <Field label={row.manual ? 'Quantity' : `Quantity (${pricingUnitLabel(row.unit).toLowerCase()})`}>
                  <Input inputMode="decimal" value={row.quantity} onChange={(e) => update(row.id, { quantity: e.target.value })} />
                </Field>
                {row.manual ? (
                  <Field label="Unit">
                    <Select options={MANUAL_UNITS} value={row.unit} onChange={(e) => update(row.id, { unit: e.target.value as PricingUnit })} />
                  </Field>
                ) : (
                  <span />
                )}
              </div>
              <div className="grid grid-cols-2 items-end gap-2">
                <Field label="Price (€)">
                  <Input inputMode="decimal" value={row.unitPrice} onChange={(e) => update(row.id, { unitPrice: e.target.value })} />
                </Field>
                <p className="pb-2 text-right font-bold">{quantity !== null && price !== null ? formatEuro(lineAmount(quantity, price)) : '—'}</p>
              </div>
            </FieldRow>
          </div>
        );
      })}
      <Button variant="secondary" icon={Plus} onClick={addManual}>
        Add manual line
      </Button>
      {totals && (
        <div className="space-y-0.5 border-t border-accent-500/30 pt-2 text-sm">
          <p className="flex justify-between">
            <span className="text-muted-300">Without IVA</span> <span className="font-bold">{formatEuro(totals.net)}</span>
          </p>
          <p className="flex justify-between">
            <span className="text-muted-300">IVA {Math.round(IVA_RATE * 100)}%</span> <span>{formatEuro(totals.iva)}</span>
          </p>
          <p className="flex justify-between">
            <span className="text-muted-300">Total</span> <span className="text-base font-bold text-white">{formatEuro(totals.total)}</span>
          </p>
        </div>
      )}
      {unpriced > 0 && <p className="text-xs text-warning-300">{unpriced} {unpriced === 1 ? 'line needs' : 'lines need'} a quantity and price before saving.</p>}
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

