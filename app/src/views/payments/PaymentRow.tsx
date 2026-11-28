import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import type { Payment } from '../../types/payment_interface';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { paymentMethodLabel } from '../../functions/payment_functions';
import { useDeletePayment } from './useDeletePayment';

// One payment or refund, on a client's or invoice's page: when, how (opens the payment), which invoices, and
// delete (for one recorded by mistake)
export function PaymentRow({ payment, clientName }: { payment: Payment; clientName?: string }) {
  const { deletePayment, deleting } = useDeletePayment();
  const refund = payment.direction === 'out';

  return (
    <div className="flex items-center gap-2 border-l-2 border-accent-400 pl-3">
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex flex-wrap items-center gap-1">
          {clientName && <Link to={`/clients/${payment.clientId}`} className="truncate font-bold hover:text-accent-300">{clientName}</Link>}
          <Link to={`/payments/${payment.id}`} className={`hover:text-accent-300 ${clientName ? 'text-muted-300' : 'font-bold'}`}>
            {formatDay(payment.date)} · {paymentMethodLabel(payment.method)}
          </Link>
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
      <IconButton icon={Trash2} label="Delete payment" onClick={() => deletePayment(payment)} disabled={deleting} />
    </div>
  );
}
