import { Banknote, CalendarClock, ClipboardList, Info, Receipt, Undo2, UserRound } from 'lucide-react';
import type { Invoice } from '../../types/invoice_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge, IconAvatar } from '../../components/ui/Badge';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { correctionText } from '../../functions/invoice_functions';
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES, invoiceAmounts, invoiceCredit, invoicePaymentStatus, isPayable } from '../../functions/payment_functions';

interface CardProps {
  invoice: Invoice;
  expanded: boolean;
  onToggle: () => void;
}

// Payment status (payable invoices), credit to move or refund, and Corrective / Corrected.
// Stacked on the right of a card; inline: side by side (tables, tiles)
export function InvoiceBadges({ invoice, inline = false }: { invoice: Invoice; inline?: boolean }) {
  const status = invoicePaymentStatus(invoice);
  return (
    <span className={inline ? 'flex flex-wrap items-center justify-center gap-1' : 'flex flex-col items-end gap-1'}>
      {isPayable(invoice) && <Badge tone={PAYMENT_STATUS_TONES[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>}
      {invoiceCredit(invoice) > 0 && <Badge tone="warning">Credit {formatEuro(invoiceCredit(invoice))}</Badge>}
      {invoice.correctsId && <Badge tone="warning">Corrective</Badge>}
      {invoice.status === 'corrected' && <Badge tone="muted">Corrected</Badge>}
    </span>
  );
}

export default function Card({ invoice, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={invoice.customer.name}
      subtitle={`${invoice.code} · ${formatEuro(invoice.total)}`}
      avatar={<IconAvatar icon={Receipt} />}
      badge={<InvoiceBadges invoice={invoice} />}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Banknote}>{invoiceAmounts(invoice)}</DetailRow>
        <DetailRow icon={CalendarClock}>Issued {formatDay(invoice.issueDate)}</DetailRow>
        {invoice.customer.taxId && <DetailRow icon={UserRound}>{invoice.customer.taxId}</DetailRow>}
        {correctionText(invoice) && <DetailRow icon={Undo2}>{correctionText(invoice)}</DetailRow>}
      </CardSection>
      <CardActions>
        <CardAction icon={ClipboardList} label="Open the work order" to={`/work-orders/${invoice.workOrderId}`} />
        <CardAction icon={Info} label={`Open ${invoice.code}`} primary to={`/invoices/${invoice.id}`} />
      </CardActions>
    </BaseCard>
  );
}
