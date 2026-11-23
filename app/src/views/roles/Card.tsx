import { Info, Lock, Users } from 'lucide-react';
import type { RoleSummary } from '../../types/role_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { builtInRole } from '../../functions/role_functions';

interface CardProps {
  role: RoleSummary;
  userCount: number;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ role, userCount, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={<Badge tone={role.tone}>{role.name}</Badge>}
      subtitle={role.description || (role.basedOn ? `Based on ${builtInRole(role.basedOn).name}` : undefined)}
      badge={role.builtIn ? <Lock className="h-4 w-4 shrink-0 text-accent-400" aria-label="Built-in" /> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        {role.description && <p>{role.description}</p>}
        {role.builtIn ? (
          <DetailRow icon={Lock}>Built-in: can’t be edited or deleted</DetailRow>
        ) : (
          role.basedOn && <DetailRow icon={Info}>Based on {builtInRole(role.basedOn).name}</DetailRow>
        )}
        <DetailRow icon={Users}>
          {userCount ? `${userCount} ${userCount === 1 ? 'user' : 'users'}` : <span className="text-muted-300">No users</span>}
        </DetailRow>
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${role.name}`} to={`/roles/${role.id}`} />
      </CardActions>
    </BaseCard>
  );
}
