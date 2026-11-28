import { IdCard, Mail, Phone } from 'lucide-react';
import type { AppUser } from '../../types/user_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ROLE_TONES, roleLabel, userStatus } from '../../functions/user_functions';

interface CardProps {
  user: AppUser;
  isMe: boolean;
  expanded: boolean;
  onToggle: () => void;
}

// Call, email and WhatsApp are on the user's page only. Later: a button to their staff or client page.
export default function Card({ user, isMe, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={isMe ? `${user.name} (you)` : user.name}
      subtitle={user.email}
      avatar={<Avatar name={user.name} />}
      badge={
        <div className="flex shrink-0 items-center gap-1">
          {userStatus(user) === 'disabled' && <Badge tone="muted">Disabled</Badge>}
          <Badge tone={ROLE_TONES[user.role]}>{roleLabel(user.role)}</Badge>
        </div>
      }
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Phone}>{user.phone || 'No phone number'}</DetailRow>
        <DetailRow icon={Mail}>{user.email}</DetailRow>
      </CardSection>
      <CardActions>
        <CardAction icon={IdCard} label={`View ${user.name}'s profile`} primary to={`/users/${user.id}`} />
      </CardActions>
    </BaseCard>
  );
}
