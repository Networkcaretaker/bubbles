import { CalendarClock, Info, Mail, MapPin, Phone, User } from 'lucide-react';
import type { Vendor } from '../../types/vendor_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { WhatsApp } from '../../components/ui/IconSets';
import { whatsappNumber } from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';
import { formatArrangements, vendorTypeLabel } from '../../functions/vendor_functions';

interface CardProps {
  vendor: Vendor;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ vendor, expanded, onToggle }: CardProps) {
  const whatsapp = whatsappNumber(vendor.phone);
  const arrangements = formatArrangements(vendor);

  return (
    <BaseCard
      title={vendor.name}
      subtitle={vendorTypeLabel(vendor.type)}
      avatar={<Avatar name={vendor.name} />}
      badge={vendor.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Contact">
        {vendor.contactPerson && <DetailRow icon={User}>{vendor.contactPerson}</DetailRow>}
        <DetailRow icon={Phone}>{vendor.phone || 'No phone'}</DetailRow>
        <DetailRow icon={Mail}>{vendor.email || 'No email'}</DetailRow>
        <DetailRow icon={MapPin}>{formatAddress(vendor.address)}</DetailRow>
      </CardSection>
      {arrangements && (
        <CardSection title="Usually">
          <DetailRow icon={CalendarClock}>{arrangements}</DetailRow>
        </CardSection>
      )}
      <CardActions>
        {vendor.phone && <CardAction icon={Phone} label={`Call ${vendor.name}`} href={`tel:${vendor.phone}`} />}
        {vendor.email && <CardAction icon={Mail} label={`Email ${vendor.name}`} href={`mailto:${vendor.email}`} />}
        {whatsapp && <CardAction icon={WhatsApp} label={`WhatsApp ${vendor.name}`} href={`https://wa.me/${whatsapp}`} />}
        <CardAction icon={Info} label={`Open ${vendor.name}`} to={`/vendors/${vendor.id}`} />
      </CardActions>
    </BaseCard>
  );
}
