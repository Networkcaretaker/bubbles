import { FlaskConical, Info } from 'lucide-react';
import type { WashProgram } from '../../types/wash_program_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { formatAmount, formatRecipeProducts } from '../../functions/washing_functions';
import { itemCategoryLabel } from '../../functions/catalog_functions';

interface CardProps {
  program: WashProgram;
  productNames: Map<string, string>;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ program, productNames, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={program.name}
      subtitle={formatRecipeProducts(program, productNames) || 'No products yet'}
      avatar={<Avatar name={program.name} />}
      badge={program.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Products">
        {program.products.length === 0 && <p className="text-muted-300">No products yet.</p>}
        {program.products.map((entry) => (
          <DetailRow key={entry.productId} icon={FlaskConical}>
            {productNames.get(entry.productId) ?? 'Unknown product'}
            {entry.amount !== null && <span className="text-muted-300"> · {formatAmount(entry.amount, entry.unit)} per load</span>}
          </DetailRow>
        ))}
      </CardSection>
      {program.defaultFor?.length > 0 && (
        <CardSection title="Default for">
          <div className="flex flex-wrap gap-1">
            {program.defaultFor.map((category) => (
              <Badge key={category}>{itemCategoryLabel(category)}</Badge>
            ))}
          </div>
        </CardSection>
      )}
      <CardActions>
        <CardAction icon={Info} label={`Open ${program.name}`} primary to={`/wash-programs/${program.id}`} />
      </CardActions>
    </BaseCard>
  );
}
