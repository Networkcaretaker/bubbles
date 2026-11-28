import { Briefcase, Info, Mail, MapPin, Phone } from 'lucide-react';
import type { Client } from '../../types/client_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { CLIENT_STATUS_TONES, clientStatusLabel, clientTypeLabel } from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';

interface CardProps {
  client: Client;
  jobCount?: number; // How many Client Jobs; undefined while loading
  expanded: boolean;
  onToggle: () => void;
}

// Call, email and WhatsApp are on the client's page only (James, 2026-11-23)
export default function Card({ client, jobCount, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={client.name}
      subtitle={clientTypeLabel(client.clientType)}
      avatar={<Avatar name={client.name} />}
      badge={<Badge tone={CLIENT_STATUS_TONES[client.status]}>{clientStatusLabel(client.status)}</Badge>}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Phone}>{client.phone || 'No phone number'}</DetailRow>
        <DetailRow icon={Mail}>{client.email || 'No email'}</DetailRow>
        <DetailRow icon={MapPin}>{formatAddress(client.address)}</DetailRow>
      </CardSection>

      <CardActions>
        <CardAction icon={Briefcase} label={`${client.name}'s Client Jobs`} count={jobCount} countWord="job" to={`/client-jobs?client=${client.id}`} />
        <CardAction icon={Info} label={`Open ${client.name}`} primary to={`/clients/${client.id}`} />
      </CardActions>
    </BaseCard>
  );
}
