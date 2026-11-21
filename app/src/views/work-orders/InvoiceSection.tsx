import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FileCheck2, Lock } from 'lucide-react';
import type { WorkOrder } from '../../types/work_order_interface';
import type { InvoiceKind } from '../../types/invoice_interface';
import type { Client } from '../../types/client_interface';
import type { Address } from '../../types/shared_interface';
import { Section } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Choice, Field, FieldRow, Input } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import { formatEuro } from '../../functions/catalog_functions';
import { chargeTotals } from '../../functions/charge_functions';
import { INVOICE_KIND_OPTIONS, SIMPLIFIED_LIMIT, defaultInvoiceKind, missingCustomerDetails, missingIssuerDetails } from '../../functions/invoice_functions';
import { invoiceHooks, settingsHooks } from '../../hooks/invoiceHooks';
import { clientHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import { InvoiceRow } from '../invoices/Main';

// The work order's invoice (Phase 10a): issued from the confirmed charges, which are then locked. A corrected invoice
// and its corrective invoice stay listed here.
export default function InvoiceSection({ order }: { order: WorkOrder }) {
  const { data: invoices = [] } = invoiceHooks.useForWorkOrder(order.id);
  const { data: client } = clientHooks.useOne(order.clientId);
  const { data: settings } = settingsHooks.useInvoicing();
  const issue = invoiceHooks.useIssue();
  const updateClient = clientHooks.useUpdate();

  const confirmed = Boolean(order.chargesConfirmed && order.charges?.length);
  if (!confirmed && invoices.length === 0) return null;

  const total = chargeTotals(order.charges ?? []).total;
  const missingIssuer = missingIssuerDetails(settings);

  const handleIssue = async (kind: InvoiceKind, details: CustomerDetails | null) => {
    try {
      if (details && client) await updateClient.mutateAsync({ id: client.id, changes: details });
      const invoice = await issue.mutateAsync({ workOrderId: order.id, kind });
      toast.success(`Invoice ${invoice.code} issued`);
    } catch {
      return; // The error message is shown automatically
    }
  };

  return (
    <Section title="Invoice">
      {order.invoiceId ? (
        <p className="flex items-center gap-1 text-xs text-muted-300">
          <Lock className="h-3 w-3" /> The charges are on invoice {order.invoiceCode}, so they’re locked. To change them, correct the invoice.
        </p>
      ) : !confirmed ? (
        <p className="text-muted-300">Confirm the charges to issue a new invoice.</p>
      ) : missingIssuer.length ? (
        <p className="flex items-center gap-1 text-warning-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Add the laundry’s {missingIssuer.join(', ')} in{' '}
            <Link to="/settings?tab=invoicing" className="underline hover:text-white">
              Settings → Invoicing
            </Link>{' '}
            before issuing invoices.
          </span>
        </p>
      ) : client ? (
        <IssueForm client={client} total={total} submitting={issue.isPending || updateClient.isPending} onIssue={handleIssue} />
      ) : null}

      {invoices.map((invoice) => (
        <InvoiceRow key={invoice.id} invoice={invoice} />
      ))}
    </Section>
  );
}

type CustomerDetails = { taxId: string; invoiceName: string; address: Address };

interface IssueFormProps {
  client: Client;
  total: number;
  submitting: boolean;
  onIssue: (kind: InvoiceKind, details: CustomerDetails | null) => Promise<void>;
}

// Full or simplified, and for a full invoice any missing client details (saved on the client)
function IssueForm({ client, total, submitting, onIssue }: IssueFormProps) {
  const [kind, setKind] = useState<InvoiceKind>(defaultInvoiceKind(client));
  const [taxId, setTaxId] = useState(client.taxId ?? '');
  const [invoiceName, setInvoiceName] = useState(client.invoiceName ?? '');
  const [address, setAddress] = useState<Address>(client.address ?? {});
  const [error, setError] = useState<string>();

  const missing = missingCustomerDetails(client);
  const needsDetails = kind === 'full' && missing.length > 0;
  const overLimit = kind === 'simplified' && total > SIMPLIFIED_LIMIT;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (needsDetails) {
      const stillMissing = missingCustomerDetails({ taxId, address });
      if (stillMissing.length) return setError(`Enter the client’s ${stillMissing.join(' and ')}`);
    }
    setError(undefined);
    await onIssue(kind, needsDetails ? { taxId: taxId.trim().toUpperCase().replace(/\s+/g, ''), invoiceName: invoiceName.trim(), address } : null);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Choice label="Kind of invoice" options={INVOICE_KIND_OPTIONS} value={kind} onChange={setKind} hint={INVOICE_KIND_OPTIONS.find((option) => option.value === kind)?.description} />
      {needsDetails && (
        <div className="space-y-3 rounded-lg border border-accent-500/50 p-2">
          <p className="text-xs text-accent-200">A full invoice needs the client’s {missing.join(' and ')}. They’re saved on {client.name}.</p>
          <FieldRow>
            <Field label="Tax number (NIF / CIF / VAT)" required error={error}>
              <Input value={taxId} onChange={(e) => setTaxId(e.target.value)} aria-invalid={Boolean(error)} />
            </Field>
            <Field label="Name on invoices" hint={`Optional; else “${client.name}”`}>
              <Input value={invoiceName} onChange={(e) => setInvoiceName(e.target.value)} />
            </Field>
          </FieldRow>
          <AddressFields value={address} onChange={setAddress} />
        </div>
      )}
      {overLimit && (
        <p className="flex items-center gap-1 text-xs text-warning-300">
          <AlertTriangle className="h-3 w-3 shrink-0" /> {formatEuro(total)} is over the {formatEuro(SIMPLIFIED_LIMIT)} limit for a simplified invoice: issue a full invoice.
        </p>
      )}
      <p className="text-xs text-muted-300">
        Once issued, an invoice can’t be changed or deleted, and the charges are locked. Mistakes are fixed with a corrective invoice.
      </p>
      <Button type="submit" icon={FileCheck2} loading={submitting} disabled={overLimit}>
        Issue invoice · {formatEuro(total)}
      </Button>
    </form>
  );
}
