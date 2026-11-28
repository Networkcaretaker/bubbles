import { Building2, CalendarClock, ClipboardList, FileText, Info, Percent } from 'lucide-react';
import type { Quote } from '../../types/quote_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge, IconAvatar } from '../../components/ui/Badge';
import { QUOTE_STATUS_TONES, isExpired, quoteNumber, quoteStatusLabel } from '../../functions/quote_functions';

interface CardProps {
  quote: Quote;
  clientName: string;
  appliesTo: string; // "All jobs", "Villa Sol", "WO-0007"…
  offer: string; // "10% off · 3 prices"
  valid: string; // "Until Fri 30 Jun 2027", "No expiry"
  expanded: boolean;
  onToggle: () => void;
}

// Status, plus "Expired" on an accepted quote past its date. Stacked on the right of a card; inline: side by side (tables)
export function QuoteBadges({ quote, inline = false }: { quote: Quote; inline?: boolean }) {
  return (
    <span className={inline ? 'flex flex-wrap items-center gap-1' : 'flex flex-col items-end gap-1'}>
      <Badge tone={QUOTE_STATUS_TONES[quote.status]}>{quoteStatusLabel(quote.status)}</Badge>
      {quote.status === 'accepted' && isExpired(quote) && <Badge tone="warning">Expired</Badge>}
    </span>
  );
}

export default function Card({ quote, clientName, appliesTo, offer, valid, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={quote.name}
      subtitle={`${quoteNumber(quote)} · ${clientName}`}
      avatar={<IconAvatar icon={FileText} />}
      badge={<QuoteBadges quote={quote} />}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Building2}>{clientName}</DetailRow>
        <DetailRow icon={ClipboardList}>{appliesTo}</DetailRow>
        <DetailRow icon={Percent}>{offer}</DetailRow>
        <DetailRow icon={CalendarClock}>{valid}</DetailRow>
      </CardSection>
      <CardActions>
        <CardAction icon={Building2} label={`Open ${clientName}`} to={`/clients/${quote.clientId}`} />
        <CardAction icon={Info} label={`Open ${quoteNumber(quote)}`} primary to={`/quotes/${quote.id}`} />
      </CardActions>
    </BaseCard>
  );
}
