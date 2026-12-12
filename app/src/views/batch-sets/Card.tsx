import { Info, Layers } from 'lucide-react';
import type { CatalogItem } from '../../types/item_interface';
import type { BatchSet } from '../../types/batch_set_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { formatSetLines } from '../../functions/item_set_functions';
import { batchSetPieceCount, batchesText } from '../../functions/batch_set_functions';
import { plural } from '../../functions/shared_functions';

interface CardProps {
  set: BatchSet;
  items: Map<string, CatalogItem>;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ set, items, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={set.name}
      subtitle={`${batchesText(set.batches.length)} · ${plural(batchSetPieceCount(set), 'piece')}`}
      avatar={<Avatar name={set.name} />}
      badge={set.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Batches">
        {set.batches.length === 0 && <p className="text-muted-300">No batches yet.</p>}
        {set.batches.map((batch, index) => (
          <DetailRow key={index} icon={Layers}>
            <span className="font-medium">{`B${index + 1} ${batch.name}`}</span>
            {batch.lines.length > 0 && <span className="text-muted-300">{` · ${formatSetLines(batch, items)}`}</span>}
          </DetailRow>
        ))}
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${set.name}`} primary to={`/batch-sets/${set.id}`} />
      </CardActions>
    </BaseCard>
  );
}
