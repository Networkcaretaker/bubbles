import { useState } from 'react';
import { Banknote, X } from 'lucide-react';
import type { Client } from '../../types/client_interface';
import type { PaymentInput } from '../../services/payment_service';
import { Section } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { formatEuro } from '../../functions/catalog_functions';
import { formatPaymentTerms } from '../../functions/client_functions';
import { invoiceCredit, invoiceDue, openInvoices, sumAmounts } from '../../functions/payment_functions';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { paymentHooks } from '../../hooks/paymentHooks';
import { toast } from '../../stores/toastStore';
import { InvoiceRow } from '../invoices/Main';
import { RecordPaymentForm } from '../payments/RecordPaymentForm';
import { PaymentRow } from '../payments/PaymentRow';

// A client's invoices and payments (Phase 10b): what they owe (oldest first), any credit, Record payment (an account
// client pays everything on their day), their last payments and every invoice
export default function InvoicesSection({ client }: { client: Client }) {
  const { data: invoices = [] } = invoiceHooks.useForClient(client.id);
  const { data: payments = [] } = paymentHooks.useForClient(client.id);
  const record = paymentHooks.useRecord();
  const [recording, setRecording] = useState(false);
  const [showAll, setShowAll] = useState(false);

  if (invoices.length === 0 && payments.length === 0) return null;
  const open = openInvoices(invoices);
  const owed = sumAmounts(open.map(invoiceDue));
  const credit = sumAmounts(invoices.map(invoiceCredit));

  const handleRecord = async (input: PaymentInput) => {
    try {
      await record.mutateAsync(input);
    } catch {
      return;
    }
    toast.success('Payment recorded');
    setRecording(false);
  };

  return (
    <Section
      title="Invoices and payments"
      actions={recording ? <IconButton icon={X} label="Cancel" active onClick={() => setRecording(false)} /> : undefined}
    >
      <p>
        {owed > 0 ? (
          <>
            Owes <span className="font-bold text-white">{formatEuro(owed)}</span> on {open.length} invoice{open.length === 1 ? '' : 's'}
          </>
        ) : (
          'Nothing owed'
        )}
        <span className="text-muted-300"> · pays {formatPaymentTerms(client).toLowerCase()}</span>
      </p>
      {credit > 0 && <p className="text-warning-300">{formatEuro(credit)} credit from corrected invoices, to move to their new invoice or refund.</p>}

      {recording ? (
        <RecordPaymentForm clientId={client.id} invoices={invoices} submitting={record.isPending} onSubmit={handleRecord} onCancel={() => setRecording(false)} />
      ) : (
        owed > 0 && (
          <Button icon={Banknote} onClick={() => setRecording(true)}>
            Record payment
          </Button>
        )
      )}

      {open.map((invoice) => (
        <InvoiceRow key={invoice.id} invoice={invoice} />
      ))}

      {payments.length > 0 && <p className="pt-2 text-xs font-medium text-accent-400">Payments</p>}
      {payments.slice(0, showAll ? undefined : 5).map((payment) => (
        <PaymentRow key={payment.id} payment={payment} />
      ))}

      {invoices.length > open.length && (
        <>
          <button type="button" className="text-xs font-medium text-accent-300 underline hover:text-white" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Hide paid and corrected invoices' : `Show all ${invoices.length} invoices and every payment`}
          </button>
          {showAll && invoices.filter((invoice) => !open.includes(invoice)).map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)}
        </>
      )}
    </Section>
  );
}
