import { Info, Shirt } from 'lucide-react';
import type { CatalogItem } from '../../types/item_interface';
import type { ItemSet } from '../../types/item_set_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { itemCategoryLabel } from '../../functions/catalog_functions';
import { formatSetLine, setPieceCount } from '../../functions/item_set_functions';
import { plural } from '../../functions/shared_functions';

interface CardProps {
  set: ItemSet;
  items: Map<string, CatalogItem>;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ set, items, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={set.name}
      subtitle={`${itemCategoryLabel(set.category)} · ${plural(setPieceCount(set), 'piece')}`}
      avatar={<Avatar name={set.name} />}
      badge={set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Items">
        {set.lines.length === 0 && <p className="text-muted-300">No items yet.</p>}
        {set.lines.map((line, index) => (
          <DetailRow key={index} icon={Shirt}>
            {formatSetLine(line, items)}
          </DetailRow>
        ))}
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${set.name}`} primary to={`/item-sets/${set.id}`} />
      </CardActions>
    </BaseCard>
  );
}
