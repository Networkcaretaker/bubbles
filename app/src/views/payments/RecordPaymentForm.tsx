import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Invoice } from '../../types/invoice_interface';
import type { PaymentMethod } from '../../types/payment_interface';
import type { PaymentInput } from '../../services/payment_service';
import { Choice, Field, FieldRow, FormActions, Input } from '../../components/ui/Form';
import { formatEuro, toPrice } from '../../functions/catalog_functions';
import { formatDay, numberToText } from '../../functions/shared_functions';
import { PAYMENT_METHOD_OPTIONS, invoiceDue, openInvoices, sumAmounts } from '../../functions/payment_functions';
import { todayString } from '../../functions/quote_functions';

export interface PaymentPreset {
  invoiceIds?: string[]; // Only these ticked (else all the client's unpaid invoices)
  amount?: number; // Fill in up to this amount, oldest first (a driver's payment)
  method?: PaymentMethod;
  note?: string;
  tripId?: string;
}

interface Props {
  clientId: string;
  invoices: Invoice[]; // The client's invoices (any state; the unpaid ones are listed)
  preset?: PaymentPreset;
  submitting: boolean;
  onSubmit: (input: PaymentInput) => Promise<void>;
  onCancel: () => void;
}

// Records money received (Phase 10b): the client's unpaid invoices, oldest first, ticked with what's due. Untick one
// or lower an amount for a part payment; the total fills in from the rows.
export function RecordPaymentForm({ clientId, invoices, preset, submitting, onSubmit, onCancel }: Props) {
  const open = openInvoices(invoices);
  const [rows, setRows] = useState(() => {
    let left = preset?.amount ?? Infinity;
    return open.map((invoice) => {
      const wanted = !preset?.invoiceIds || preset.invoiceIds.includes(invoice.id);
      const amount = wanted ? Math.min(invoiceDue(invoice), left) : 0;
      left -= amount;
      return { invoice, ticked: wanted && amount > 0, amount: numberToText(Math.round(amount * 100) / 100) };
    });
  });
  const [method, setMethod] = useState<PaymentMethod>(preset?.method ?? 'cash');
  const [date, setDate] = useState(todayString());
  const [reference, setReference] = useState('');
  const [note, setNote] = useState(preset?.note ?? '');
  const [error, setError] = useState<string>();

  const chosen = rows.filter((row) => row.ticked);
  const total = sumAmounts(chosen.map((row) => toPrice(row.amount) ?? 0));
  const update = (index: number, changes: Partial<(typeof rows)[number]>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen.length) return setError('Tick at least one invoice');
    for (const row of chosen) {
      const amount = toPrice(row.amount);
      if (!amount) return setError(`${row.invoice.code}: enter an amount`);
      if (amount > invoiceDue(row.invoice) + 0.005) return setError(`${row.invoice.code} only has ${formatEuro(invoiceDue(row.invoice))} left to pay`);
    }
    if (preset?.amount && Math.abs(total - preset.amount) > 0.005) return setError(`The driver took ${formatEuro(preset.amount)}; the amounts add up to ${formatEuro(total)}`);
    setError(undefined);
    await onSubmit({
      clientId,
      date,
      method,
      reference,
      note,
      allocations: chosen.map((row) => ({ invoiceId: row.invoice.id, amount: toPrice(row.amount) ?? 0 })),
      tripId: preset?.tripId ?? null,
    });
  };

  if (!open.length) {
    return (
      <div className="space-y-2">
        <p className="text-muted-300">No unpaid invoices for this client{preset?.tripId ? ' yet: issue the work order’s invoice first' : ''}.</p>
        <FormActions onCancel={onCancel} submitLabel="Record payment" submitting={false} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="space-y-1">
        {rows.map((row, index) => (
          <div key={row.invoice.id} className="flex items-center gap-2 rounded-md border border-accent-500/40 px-2 py-1">
            <input type="checkbox" className="h-4 w-4 accent-accent-500" checked={row.ticked} onChange={() => update(index, { ticked: !row.ticked })} aria-label={`Pay ${row.invoice.code}`} />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-bold">{row.invoice.code}</span>
              <span className="block text-xs text-muted-300">
                {formatDay(row.invoice.issueDate)} · {formatEuro(invoiceDue(row.invoice))} due of {formatEuro(row.invoice.total)}
              </span>
            </span>
            {/* Fixed width: the shared input style is full width */}
            <div className="w-28 shrink-0">
              <Input className="text-right" inputMode="decimal" value={row.amount} disabled={!row.ticked} onChange={(e) => update(index, { amount: e.target.value })} aria-label={`Amount for ${row.invoice.code}`} />
            </div>
          </div>
        ))}
        <p className="text-right text-sm font-bold text-white">Total {formatEuro(total)}</p>
      </div>
      <Choice label="Method" options={PAYMENT_METHOD_OPTIONS} value={method} onChange={setMethod} />
      <FieldRow>
        <Field label="Paid on">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Reference" hint="Optional, e.g. the transfer’s reference">
          <Input value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
      </FieldRow>
      <Field label="Note" hint="Optional">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={`Record ${formatEuro(total)}`} />
    </form>
  );
}
