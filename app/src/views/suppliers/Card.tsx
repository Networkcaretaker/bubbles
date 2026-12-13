import { CalendarClock, Globe, Info, Mail, MapPin, Phone } from 'lucide-react';
import type { Supplier } from '../../types/supplier_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { WhatsApp } from '../../components/ui/IconSets';
import { whatsappNumber } from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';
import { formatSupplierUsual, websiteHref } from '../../functions/supplier_functions';

interface CardProps {
  supplier: Supplier;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ supplier, expanded, onToggle }: CardProps) {
  const whatsapp = whatsappNumber(supplier.phone);
  const usual = formatSupplierUsual(supplier);

  return (
    <BaseCard
      title={supplier.name}
      subtitle={usual || 'Supplier'}
      avatar={<Avatar name={supplier.name} />}
      badge={supplier.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Contact info">
        <DetailRow icon={Phone}>{supplier.phone || 'No phone'}</DetailRow>
        <DetailRow icon={Mail}>{supplier.email || 'No email'}</DetailRow>
        {supplier.website && <DetailRow icon={Globe}>{supplier.website}</DetailRow>}
        <DetailRow icon={MapPin}>{formatAddress(supplier.address)}</DetailRow>
      </CardSection>
      {usual && (
        <CardSection title="Usually">
          <DetailRow icon={CalendarClock}>{usual}</DetailRow>
        </CardSection>
      )}
      <CardActions>
        {supplier.phone && <CardAction icon={Phone} label={`Call ${supplier.name}`} href={`tel:${supplier.phone}`} />}
        {supplier.email && <CardAction icon={Mail} label={`Email ${supplier.name}`} href={`mailto:${supplier.email}`} />}
        {whatsapp && <CardAction icon={WhatsApp} label={`WhatsApp ${supplier.name}`} href={`https://wa.me/${whatsapp}`} />}
        {supplier.website && <CardAction icon={Globe} label={`Open ${supplier.name}'s website`} href={websiteHref(supplier.website)} />}
        <CardAction icon={Info} label={`Open ${supplier.name}`} primary to={`/suppliers/${supplier.id}`} />
      </CardActions>
    </BaseCard>
  );
}
