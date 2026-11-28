import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Building2, CalendarClock, CreditCard, Hash, Receipt, StickyNote, Trash2, Truck } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { paymentMethodLabel } from '../../functions/payment_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { clientHooks } from '../../hooks/clientHooks';
import { useDeletePayment } from './useDeletePayment';

// One payment or refund: who, when, how, and the invoices it paid (each a link to the invoice).
// A payment can't be changed; one recorded by mistake is deleted and recorded again.
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const paymentQuery = paymentHooks.useOne(id);
  const payment = paymentQuery.data;
  const { data: client } = clientHooks.useOne(payment?.clientId);
  const { deletePayment, deleting } = useDeletePayment();

  const backButton = <IconButton icon={ArrowLeft} label="Back to payments" onClick={() => navigate('/payments')} />;

  if (paymentQuery.isLoading) {
    return (
      <BasePage title="Payment" icon={Banknote} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (paymentQuery.error || !payment) {
    return (
      <BasePage title="Payment" icon={Banknote} actions={backButton}>
        <ErrorState message={paymentQuery.error?.message ?? 'Payment not found.'} onRetry={() => paymentQuery.refetch()} />
      </BasePage>
    );
  }

  const refund = payment.direction === 'out';
  const handleDelete = async () => {
    if (await deletePayment(payment)) navigate('/payments');
  };

  return (
    <BasePage
      title={refund ? 'Refund' : 'Payment'}
      icon={Banknote}
      actions={
        <>
          <IconButton icon={Trash2} label={`Delete this ${refund ? 'refund' : 'payment'}`} onClick={handleDelete} disabled={deleting} />
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <p className={`min-w-0 flex-1 truncate text-lg font-bold ${refund ? 'text-warning-300' : 'text-white'}`}>
            {formatEuro(payment.amount)} · {client?.name ?? 'Client'}
          </p>
          {refund && <Badge tone="warning">Refund</Badge>}
          {payment.tripId && <Badge tone="muted">Driver</Badge>}
        </div>
        <p className="text-xs text-accent-300">
          {paymentMethodLabel(payment.method)} · {formatDay(payment.date)}
        </p>
      </Panel>

      <Section title="Details">
        <DetailRow icon={Building2}>
          <Link to={`/clients/${payment.clientId}`} className="hover:text-accent-300">
            {client?.name ?? 'Client'}
          </Link>
        </DetailRow>
        <DetailRow icon={CalendarClock}>{formatDay(payment.date)}</DetailRow>
        <DetailRow icon={CreditCard}>{paymentMethodLabel(payment.method)}</DetailRow>
        {payment.reference && <DetailRow icon={Hash}>Ref {payment.reference}</DetailRow>}
        {payment.note && <DetailRow icon={StickyNote}>{payment.note}</DetailRow>}
        {payment.tripId && <DetailRow icon={Truck}>Taken by the driver on a trip</DetailRow>}
      </Section>

      <Section title={payment.allocations.length === 1 ? 'Invoice' : `Invoices (${payment.allocations.length})`}>
        {payment.allocations.map((entry) => (
          <Link
            key={entry.invoiceId}
            to={`/invoices/${entry.invoiceId}`}
            className="flex items-center gap-2 rounded-lg border border-accent-500/40 bg-brand-900/60 px-3 py-2 text-sm hover:border-accent-300"
          >
            <Receipt className="h-4 w-4 shrink-0 text-accent-400" />
            <span className="min-w-0 flex-1 truncate font-bold text-white">{entry.invoiceCode}</span>
            <span className={`shrink-0 font-bold ${entry.amount < 0 ? 'text-warning-300' : 'text-accent-100'}`}>{formatEuro(entry.amount)}</span>
          </Link>
        ))}
      </Section>

      <RecordSection timestamp={payment.timestamp} createdBy={payment.createdBy} updatedBy={payment.updatedBy} />
    </BasePage>
  );
}
