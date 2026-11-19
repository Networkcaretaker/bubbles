import { useState } from 'react';
import type { FormEvent } from 'react';
import { CircleDollarSign, Pencil, Receipt } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { Outsourcing, VendorInvoice } from '../../types/outsourcing_interface';
import type { Vendor, VendorPaymentMethod } from '../../types/vendor_interface';
import type { Service } from '../../types/service_interface';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { Badge } from '../../components/ui/Badge';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { formatEuro, pricingUnitLabel, toPrice } from '../../functions/catalog_functions';
import { VENDOR_PAYMENT_OPTIONS, vendorPaymentLabel } from '../../functions/vendor_functions';
import { IVA_RATE_OPTIONS, expectedCost, ivaFrom } from '../../functions/outsourcing_functions';
import { formatDueDate, toDayString } from '../../functions/work_order_functions';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { toast } from '../../stores/toastStore';

interface CostBlockProps {
  record: Outsourcing;
  batch?: Batch;
  vendor?: Vendor;
  services: Map<string, Service>;
}

// What it should cost (the vendor's prices × the batch), what they invoiced (base, IVA, total), and paying it
export function CostBlock({ record, batch, vendor, services }: CostBlockProps) {
  const setInvoice = outsourcingHooks.useSetInvoice();
  const markPaid = outsourcingHooks.useMarkPaid();
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<string>(record.invoice?.paymentMethod ?? vendor?.paymentMethod ?? '');

  const cost = expectedCost(record, batch, vendor?.prices ?? []);
  const invoice = record.invoice;
  const difference = invoice && cost.total !== null ? Math.round((invoice.base - cost.total) * 100) / 100 : null;

  const saveInvoice = async (value: VendorInvoice) => {
    try {
      await setInvoice.mutateAsync({ id: record.id, invoice: value });
    } catch {
      return;
    }
    toast.success('Invoice saved');
    setEditing(false);
  };

  const pay = async () => {
    try {
      await markPaid.mutateAsync({ id: record.id, paymentMethod: (method || null) as VendorPaymentMethod | null });
    } catch {
      return;
    }
    toast.success('Marked as paid');
  };

  return (
    <div className="space-y-1 rounded-md bg-brand-950/40 p-2 text-xs">
      {/* Expected cost */}
      <p className="flex flex-wrap items-center gap-1 text-accent-100">
        <CircleDollarSign className="h-3 w-3" aria-hidden="true" />
        Expected cost:{' '}
        {cost.total !== null ? (
          <span className="font-bold text-white">{formatEuro(cost.total)}</span>
        ) : (
          <span className="text-muted-300">{cost.lines.length || cost.missing.length ? 'can’t be worked out' : 'no services'}</span>
        )}
      </p>
      {cost.lines.map((line) => (
        <p key={line.serviceId} className="pl-4 text-muted-300">
          {services.get(line.serviceId)?.name ?? 'Service'}: {formatEuro(line.cost)} {pricingUnitLabel(line.unit).toLowerCase()} ×{' '}
          {line.quantity ?? (line.unit === 'per_load' ? 'loads not entered' : line.unit === 'per_kg' ? 'weight not entered' : '?')}
          {line.amount !== null && ` = ${formatEuro(line.amount)}`}
        </p>
      ))}
      {cost.missing.length > 0 && (
        <p className="pl-4 text-warning-300">
          No price from {vendor?.name ?? 'the vendor'} for {cost.missing.map((id) => services.get(id)?.name ?? 'a service').join(', ')} (add it on the vendor page)
        </p>
      )}

      {/* Their invoice */}
      {editing ? (
        <InvoiceForm initial={invoice ?? undefined} expected={cost.total} onSubmit={saveInvoice} onCancel={() => setEditing(false)} submitting={setInvoice.isPending} />
      ) : invoice ? (
        <div className="space-y-1 border-t border-brand-800 pt-1">
          <p className="flex flex-wrap items-center gap-2 text-accent-100">
            <Receipt className="h-3 w-3" aria-hidden="true" />
            Invoice {invoice.number} · {formatDueDate(invoice.date)}
            <IconButton icon={Pencil} label="Edit the invoice" onClick={() => setEditing(true)} />
          </p>
          <p className="pl-4">
            {formatEuro(invoice.base)} + IVA {invoice.ivaRate}% {formatEuro(invoice.ivaAmount)} = <span className="font-bold text-white">{formatEuro(invoice.total)}</span>
            {difference !== null && difference !== 0 && (
              <span className={difference > 0 ? 'text-warning-300' : 'text-success-300'}>
                {' '}
                ({difference > 0 ? '+' : ''}
                {formatEuro(difference)} vs expected, before IVA)
              </span>
            )}
          </p>
          {invoice.paidDate ? (
            <p className="pl-4">
              <Badge tone="success">Paid</Badge> {formatDueDate(invoice.paidDate)}
              {invoice.paymentMethod && ` · ${vendorPaymentLabel(invoice.paymentMethod)}`}
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pl-4">
              <Badge tone="warning">Not paid</Badge>
              <Select placeholder="How?" options={VENDOR_PAYMENT_OPTIONS} value={method} onChange={(e) => setMethod(e.target.value)} className="!w-32" aria-label="Paid by" />
              <Button variant="secondary" onClick={pay} loading={markPaid.isPending}>
                Paid today
              </Button>
            </div>
          )}
        </div>
      ) : (
        record.status !== 'to-send' && (
          <Button variant="secondary" icon={Receipt} onClick={() => setEditing(true)}>
            Add their invoice
          </Button>
        )
      )}
    </div>
  );
}

// ---------- The invoice form: number, date, base, IVA % (amount and total worked out, changeable) ----------

function InvoiceForm({
  initial,
  expected,
  onSubmit,
  onCancel,
  submitting,
}: {
  initial?: VendorInvoice;
  expected: number | null;
  onSubmit: (invoice: VendorInvoice) => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
}) {
  const [number, setNumber] = useState(initial?.number ?? '');
  const [date, setDate] = useState(initial?.date ?? toDayString(new Date()));
  const [base, setBase] = useState(initial ? String(initial.base) : expected !== null ? String(expected) : '');
  const [rate, setRate] = useState(String(initial?.ivaRate ?? 21));
  const [ivaText, setIvaText] = useState<string | null>(initial ? String(initial.ivaAmount) : null); // null = worked out
  const [error, setError] = useState<string>();

  const baseValue = toPrice(base);
  const rateValue = Number(rate);
  const worked = baseValue !== null ? ivaFrom(baseValue, rateValue) : null;
  const ivaValue = ivaText !== null ? toPrice(ivaText) : (worked?.ivaAmount ?? null);
  const total = baseValue !== null && ivaValue !== null ? Math.round((baseValue + ivaValue) * 100) / 100 : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!number.trim()) return setError('Enter the invoice number');
    if (!date) return setError('Enter the invoice date');
    if (baseValue === null) return setError('Enter the amount before IVA');
    if (ivaValue === null || total === null) return setError('Enter the IVA amount');
    setError(undefined);
    await onSubmit({
      number: number.trim(),
      date,
      base: baseValue,
      ivaRate: rateValue,
      ivaAmount: ivaValue,
      total,
      paidDate: initial?.paidDate ?? null,
      paymentMethod: initial?.paymentMethod ?? null,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2 border-t border-brand-800 pt-2">
      <FieldRow>
        <Field label="Invoice number" required>
          <Input value={number} onChange={(e) => setNumber(e.target.value)} autoFocus />
        </Field>
        <Field label="Invoice date" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </FieldRow>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Base (€)" required hint={expected !== null ? `Expected ${formatEuro(expected)}` : undefined}>
          <Input inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} />
        </Field>
        <Field label="IVA">
          <Select
            options={IVA_RATE_OPTIONS.map((value) => ({ value: String(value), label: `${value}%` }))}
            value={rate}
            onChange={(e) => {
              setRate(e.target.value);
              setIvaText(null); // Worked out again from the new rate
            }}
          />
        </Field>
        <Field label="IVA (€)">
          <Input inputMode="decimal" value={ivaText ?? (worked ? String(worked.ivaAmount) : '')} onChange={(e) => setIvaText(e.target.value)} />
        </Field>
      </div>
      <p className="text-accent-100">
        Total: <span className="font-bold text-white">{total !== null ? formatEuro(total) : '—'}</span>
      </p>
      {error && <p className="text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Save invoice" />
    </form>
  );
}
