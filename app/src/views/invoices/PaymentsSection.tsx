import { useState } from 'react';
import type { FormEvent } from 'react';
import { Banknote, Undo2 } from 'lucide-react';
import type { Invoice } from '../../types/invoice_interface';
import type { PaymentMethod } from '../../types/payment_interface';
import type { PaymentInput } from '../../services/payment_service';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Choice, Field, FieldRow, FormActions, Input } from '../../components/ui/Form';
import { formatEuro, toPrice } from '../../functions/catalog_functions';
import { PAYMENT_METHOD_OPTIONS, PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES, invoiceCredit, invoiceDue, invoicePaymentStatus, isPayable } from '../../functions/payment_functions';
import { numberToText } from '../../functions/shared_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { toast } from '../../stores/toastStore';
import { RecordPaymentForm } from '../payments/RecordPaymentForm';
import { PaymentRow } from '../payments/PaymentRow';

// An invoice's payments (Phase 10b): what's paid and due, its payments, and Record payment. A corrected invoice shows
// the client's credit still on it, which moves to the work order's next invoice, or can be refunded.
export default function PaymentsSection({ invoice }: { invoice: Invoice }) {
  const { data: payments = [] } = paymentHooks.useForInvoice(invoice.id);
  const record = paymentHooks.useRecord();
  const refund = paymentHooks.useRefund();
  const [mode, setMode] = useState<'record' | 'refund' | null>(null);

  if (invoice.correctsId) return null; // Corrective invoices aren't paid
  const payable = isPayable(invoice);
  const due = invoiceDue(invoice);
  const credit = invoiceCredit(invoice);
  const status = invoicePaymentStatus(invoice);
  if (!payable && credit <= 0 && payments.length === 0) return null;

  const handleRecord = async (input: PaymentInput) => {
    try {
      await record.mutateAsync(input);
    } catch {
      return;
    }
    toast.success('Payment recorded');
    setMode(null);
  };

  const handleRefund = async (amount: number, method: PaymentMethod, note: string) => {
    try {
      await refund.mutateAsync({ clientId: invoice.clientId, invoiceId: invoice.id, amount, method, note });
    } catch {
      return;
    }
    toast.success('Refund recorded');
    setMode(null);
  };

  return (
    <Section title="Payments">
      {payable ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={PAYMENT_STATUS_TONES[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>
          <span>
            {formatEuro(invoice.amountPaid ?? 0)} paid · <span className={due > 0 ? 'font-bold text-white' : ''}>{formatEuro(due)} due</span>
          </span>
        </div>
      ) : credit > 0 ? (
        <p className="text-warning-300">
          {formatEuro(credit)} paid on this invoice is the client’s credit. It moves to the work order’s next invoice when that’s issued; refund
          anything that isn’t needed.
        </p>
      ) : null}

      {payments.map((payment) => (
        <PaymentRow key={payment.id} payment={payment} />
      ))}

      {mode === 'record' ? (
        <RecordPaymentForm clientId={invoice.clientId} invoices={[invoice]} submitting={record.isPending} onSubmit={handleRecord} onCancel={() => setMode(null)} />
      ) : mode === 'refund' ? (
        <RefundForm credit={credit} submitting={refund.isPending} onSubmit={handleRefund} onCancel={() => setMode(null)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {payable && due > 0 && (
            <Button icon={Banknote} onClick={() => setMode('record')}>
              Record payment
            </Button>
          )}
          {credit > 0 && (
            <Button variant="secondary" icon={Undo2} onClick={() => setMode('refund')}>
              Refund credit
            </Button>
          )}
        </div>
      )}
    </Section>
  );
}

interface RefundFormProps {
  credit: number;
  submitting: boolean;
  onSubmit: (amount: number, method: PaymentMethod, note: string) => Promise<void>;
  onCancel: () => void;
}

function RefundForm({ credit, submitting, onSubmit, onCancel }: RefundFormProps) {
  const [amount, setAmount] = useState(numberToText(credit));
  const [method, setMethod] = useState<PaymentMethod>('transfer');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const value = toPrice(amount);
    if (!value) return setError('Enter the amount refunded');
    if (value > credit + 0.005) return setError(`Only ${formatEuro(credit)} of credit is left`);
    setError(undefined);
    await onSubmit(value, method, note);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-lg border border-warning-400/60 p-2">
      <Choice label="Refunded by" options={PAYMENT_METHOD_OPTIONS} value={method} onChange={setMethod} />
      <FieldRow>
        <Field label="Amount (€)" required error={error}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={Boolean(error)} />
        </Field>
        <Field label="Note" hint="Optional">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Record refund" />
    </form>
  );
}
