import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import type { Payment } from '../../types/payment_interface';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { paymentMethodLabel } from '../../functions/payment_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// One payment or refund: when, how, which invoices, and delete (for one recorded by mistake)
export function PaymentRow({ payment, clientName }: { payment: Payment; clientName?: string }) {
  const remove = paymentHooks.useRemove();
  const refund = payment.direction === 'out';

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete this ${refund ? 'refund' : 'payment'} of ${formatEuro(Math.abs(payment.amount))}?`,
      message: `Only for one recorded by mistake. ${payment.allocations.map((entry) => entry.invoiceCode).join(', ')} ${refund ? 'get the credit back' : 'will show as unpaid again'}${payment.tripId ? ', and the driver’s payment goes back to “to record”' : ''}.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(payment.id);
    } catch {
      return;
    }
    toast.success(refund ? 'Refund deleted' : 'Payment deleted');
  };

  return (
    <div className="flex items-center gap-2 border-l-2 border-accent-400 pl-3">
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex flex-wrap items-center gap-1">
          {clientName && <Link to={`/clients/${payment.clientId}`} className="truncate font-bold hover:text-accent-300">{clientName}</Link>}
          <span className={clientName ? 'text-muted-300' : 'font-bold'}>
            {formatDay(payment.date)} · {paymentMethodLabel(payment.method)}
          </span>
          {refund && <Badge tone="warning">Refund</Badge>}
          {payment.tripId && <Badge tone="muted">Driver</Badge>}
        </span>
        <span className="block text-xs text-muted-300">
          {payment.allocations.map((entry, index) => (
            <span key={entry.invoiceId}>
              {index > 0 && ', '}
              <Link to={`/invoices/${entry.invoiceId}`} className="hover:text-accent-300">
                {entry.invoiceCode}
              </Link>{' '}
              {formatEuro(entry.amount)}
            </span>
          ))}
          {payment.reference && ` · ref ${payment.reference}`}
          {payment.note && ` · ${payment.note}`}
          {payment.createdBy && ` · ${payment.createdBy.name}`}
        </span>
      </span>
      <span className={`shrink-0 font-bold ${refund ? 'text-warning-300' : 'text-accent-100'}`}>{formatEuro(payment.amount)}</span>
      <IconButton icon={Trash2} label="Delete payment" onClick={handleDelete} disabled={remove.isPending} />
    </div>
  );
}
