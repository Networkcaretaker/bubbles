import { Info, Ruler } from 'lucide-react';
import type { Product } from '../../types/product_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { productTypeLabel, productUnitLabel } from '../../functions/washing_functions';
import { latestNoteText } from '../../functions/note_functions';

interface CardProps {
  product: Product;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ product, expanded, onToggle }: CardProps) {
  return (
    <BaseCard
      title={product.name}
      subtitle={productTypeLabel(product.type)}
      avatar={<Avatar name={product.name} />}
      badge={product.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Details">
        {product.unit ? <DetailRow icon={Ruler}>Measured in {productUnitLabel(product.unit)}</DetailRow> : <p className="text-muted-300">No usual unit yet.</p>}
      </CardSection>
      {latestNoteText(product.notes) && <CardSection title="Latest note">{latestNoteText(product.notes)}</CardSection>}
      <CardActions>
        <CardAction icon={Info} label={`Open ${product.name}`} primary to={`/products/${product.id}`} />
      </CardActions>
    </BaseCard>
  );
}
