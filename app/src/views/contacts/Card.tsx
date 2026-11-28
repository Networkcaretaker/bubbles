import { Building2, Handshake, IdCard, Mail, MapPin, Phone } from 'lucide-react';
import type { Contact } from '../../types/contact_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { contactRoleLabel } from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';

interface CardProps {
  contact: Contact;
  linkedName?: string; // The client or vendor it's linked to
  expanded: boolean;
  onToggle: () => void;
}

// Call, email and WhatsApp are on the contact's page only (James, 2026-11-23). The linked client (or vendor) has
// its own button.
export default function Card({ contact, linkedName, expanded, onToggle }: CardProps) {
  const LinkIcon = contact.vendorId ? Handshake : Building2;
  const linkedPage = contact.clientId ? `/clients/${contact.clientId}` : contact.vendorId ? `/vendors/${contact.vendorId}` : undefined;

  return (
    <BaseCard
      title={contact.name}
      subtitle={linkedName ?? 'Not linked'}
      avatar={<Avatar name={contact.name} />}
      badge={contact.role ? <Badge>{contactRoleLabel(contact.role)}</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        {linkedName && <DetailRow icon={LinkIcon}>{linkedName}</DetailRow>}
        <DetailRow icon={Phone}>{contact.phone || 'No phone number'}</DetailRow>
        <DetailRow icon={Mail}>{contact.email || 'No email'}</DetailRow>
        <DetailRow icon={MapPin}>{formatAddress(contact.address ?? {})}</DetailRow>
      </CardSection>
      <CardActions>
        {linkedPage && <CardAction icon={LinkIcon} label={`Open ${linkedName ?? (contact.vendorId ? 'vendor' : 'client')}`} to={linkedPage} />}
        <CardAction icon={IdCard} label={`Open ${contact.name}`} primary to={`/contacts/${contact.id}`} />
      </CardActions>
    </BaseCard>
  );
}
