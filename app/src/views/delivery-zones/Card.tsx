import { Info, MapPin } from 'lucide-react';
import type { DeliveryZone } from '../../types/delivery_zone_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { formatZonePrice } from '../../functions/delivery_functions';

interface CardProps {
  zone: DeliveryZone;
  jobCount: number; // Client Jobs with this as their usual zone
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ zone, jobCount, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={zone.name}
      subtitle={formatZonePrice(zone)}
      avatar={<Avatar name={zone.name} />}
      badge={zone.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Ports and towns">
        {zone.places.length === 0 ? (
          <p className="text-muted-300">None listed yet.</p>
        ) : (
          <DetailRow icon={MapPin}>{zone.places.join(', ')}</DetailRow>
        )}
      </CardSection>
      <CardSection title="Client Jobs">
        <p className={jobCount ? '' : 'text-muted-300'}>{jobCount ? `${jobCount} use this as their usual zone` : 'None use it yet.'}</p>
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${zone.name}`} primary to={`/delivery-zones/${zone.id}`} />
      </CardActions>
    </BaseCard>
  );
}
