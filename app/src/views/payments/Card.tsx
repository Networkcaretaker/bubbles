import { Link } from 'react-router-dom';
import { Banknote, Hash, Info, Receipt, StickyNote, UserRound } from 'lucide-react';
import type { Payment } from '../../types/payment_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge, IconAvatar } from '../../components/ui/Badge';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { paymentMethodLabel } from '../../functions/payment_functions';

interface CardProps {
  payment: Payment;
  clientName: string;
  expanded: boolean;
  onToggle: () => void;
}

// Refund and Driver (taken on a trip). Stacked on the right of a card; inline: side by side (tables, tiles)
export function PaymentBadges({ payment, inline = false }: { payment: Payment; inline?: boolean }) {
  if (payment.direction !== 'out' && !payment.tripId) return null;
  return (
    <span className={inline ? 'flex flex-wrap items-center justify-center gap-1' : 'flex flex-col items-end gap-1'}>
      {payment.direction === 'out' && <Badge tone="warning">Refund</Badge>}
      {payment.tripId && <Badge tone="muted">Driver</Badge>}
    </span>
  );
}

// The invoices a payment went to, each a link: "F2026-0003 €40.00, F2026-0004 €80.00"
export function InvoiceLinks({ payment }: { payment: Payment }) {
  return (
    <span>
      {payment.allocations.map((entry, index) => (
        <span key={entry.invoiceId}>
          {index > 0 && ', '}
          <Link to={`/invoices/${entry.invoiceId}`} className="font-medium hover:text-accent-300">
            {entry.invoiceCode}
          </Link>{' '}
          {formatEuro(entry.amount)}
        </span>
      ))}
    </span>
  );
}

export default function Card({ payment, clientName, expanded, onToggle }: CardProps) {
  const single = payment.allocations.length === 1 ? payment.allocations[0] : undefined;
  return (
    <BaseCard
      title={`${formatEuro(payment.amount)} · ${clientName}`}
      subtitle={`${formatDay(payment.date)} · ${paymentMethodLabel(payment.method)}`}
      avatar={<IconAvatar icon={Banknote} />}
      badge={<PaymentBadges payment={payment} />}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Receipt}>
          <InvoiceLinks payment={payment} />
        </DetailRow>
        {payment.reference && <DetailRow icon={Hash}>Ref {payment.reference}</DetailRow>}
        {payment.note && <DetailRow icon={StickyNote}>{payment.note}</DetailRow>}
        {payment.createdBy && <DetailRow icon={UserRound}>Recorded by {payment.createdBy.name}</DetailRow>}
      </CardSection>
      <CardActions>
        {/* One invoice: straight to it. Several: they're linked above and on the payment's page */}
        {single && <CardAction icon={Receipt} label={`Open ${single.invoiceCode}`} to={`/invoices/${single.invoiceId}`} />}
        <CardAction icon={Info} label={`Open this ${payment.direction === 'out' ? 'refund' : 'payment'}`} primary to={`/payments/${payment.id}`} />
      </CardActions>
    </BaseCard>
  );
}
