import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardList, Printer, Receipt, Undo2, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, FormActions, Input } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { invoiceKindLabel } from '../../functions/invoice_functions';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { workOrderNumber } from '../../functions/work_order_functions';
import { toast } from '../../stores/toastStore';
import { InvoiceDocument } from './Document';
import PaymentsSection from './PaymentsSection';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const invoiceQuery = invoiceHooks.useOne(id);
  const invoice = invoiceQuery.data;
  const { data: order } = workOrderHooks.useOne(invoice?.workOrderId);
  const correct = invoiceHooks.useCorrect();
  const [correcting, setCorrecting] = useState(false);

  const backButton = <IconButton icon={ArrowLeft} label="Back to invoices" onClick={() => navigate('/invoices')} />;

  if (invoiceQuery.isLoading) {
    return (
      <BasePage title="Invoice" icon={Receipt} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (invoiceQuery.error || !invoice) {
    return (
      <BasePage title="Invoice" icon={Receipt} actions={backButton}>
        <ErrorState message={invoiceQuery.error?.message ?? 'Invoice not found.'} onRetry={() => invoiceQuery.refetch()} />
      </BasePage>
    );
  }

  const corrective = Boolean(invoice.correctsId);
  const canCorrect = !corrective && invoice.status === 'issued';

  const handleCorrect = async (reason: string) => {
    let created;
    try {
      created = await correct.mutateAsync({ id: invoice.id, reason });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${created.code} issued: ${invoice.code} is cancelled. The work order's charges can be changed and invoiced again.`);
    setCorrecting(false);
    navigate(`/invoices/${created.id}`);
  };

  return (
    <BasePage
      title={invoice.code}
      icon={Receipt}
      actions={
        <>
          <IconButton icon={Printer} label="Print or save as PDF" onClick={() => window.print()} />
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-lg font-bold text-white">
            {invoice.code} · {invoice.customer.name}
          </p>
          <Badge tone={corrective ? 'warning' : 'brand'}>{corrective ? 'Corrective' : invoiceKindLabel(invoice.kind)}</Badge>
          {invoice.status === 'corrected' && <Badge tone="muted">Corrected</Badge>}
        </div>
        <p className="text-xs text-accent-300">
          {formatEuro(invoice.total)} incl. IVA · issued {formatDay(invoice.issueDate)}
          {invoice.createdBy && ` by ${invoice.createdBy.name}`}
        </p>
      </Panel>

      <Section title="Details">
        <DetailRow icon={ClipboardList}>
          <Link to={`/work-orders/${invoice.workOrderId}`} className="hover:text-accent-300">
            Work order {order ? workOrderNumber(order) : ''}
          </Link>
        </DetailRow>
        {corrective && (
          <p>
            Cancels{' '}
            <Link to={`/invoices/${invoice.correctsId}`} className="font-bold hover:text-accent-300">
              {invoice.correctsCode}
            </Link>
            : {invoice.correctionReason}
          </p>
        )}
        {invoice.status === 'corrected' && (
          <p className="text-warning-300">
            Cancelled by{' '}
            <Link to={`/invoices/${invoice.correctedById}`} className="font-bold underline hover:text-white">
              {invoice.correctedByCode}
            </Link>
            . It’s kept, as every issued invoice must be.
          </p>
        )}
        {canCorrect && !correcting && (
          <Button variant="secondary" icon={Undo2} onClick={() => setCorrecting(true)}>
            Correct this invoice
          </Button>
        )}
        {correcting && <CorrectForm code={invoice.code} onSubmit={handleCorrect} onCancel={() => setCorrecting(false)} submitting={correct.isPending} />}
      </Section>

      <PaymentsSection invoice={invoice} />

      <InvoiceDocument invoice={invoice} />
    </BasePage>
  );
}

// Why it's being corrected; issuing the corrective invoice cancels this one in full
function CorrectForm({ code, onSubmit, onCancel, submitting }: { code: string; onSubmit: (reason: string) => Promise<void>; onCancel: () => void; submitting: boolean }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) return setError('Say why, e.g. wrong number of duvets');
    setError(undefined);
    await onSubmit(reason.trim());
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-lg border border-warning-400/60 p-2">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm text-warning-300">
          This issues a corrective invoice (series R) that cancels {code} in full. The work order's charges then unlock, so you can fix them and issue a new
          invoice. {code} itself is kept.
        </p>
        <IconButton icon={X} label="Cancel" active onClick={onCancel} />
      </div>
      <Field label="Reason" required error={error}>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(error)} autoFocus />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Issue corrective invoice" />
    </form>
  );
}
