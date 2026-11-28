import { Info, Store, Tag } from 'lucide-react';
import type { Product } from '../../types/product_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { productTypeLabel } from '../../functions/washing_functions';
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
      subtitle={[productTypeLabel(product.type), product.brand].filter(Boolean).join(' · ')}
      avatar={<Avatar name={product.name} />}
      badge={product.status === 'inactive' ? <Badge tone="muted">Inactive</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection title="Details">
        {product.brand && <DetailRow icon={Tag}>{product.brand}</DetailRow>}
        {product.supplier && <DetailRow icon={Store}>{product.supplier}</DetailRow>}
        {!product.brand && !product.supplier && <p className="text-muted-300">No brand or supplier yet.</p>}
      </CardSection>
      {latestNoteText(product.notes) && <CardSection title="Latest note">{latestNoteText(product.notes)}</CardSection>}
      <CardActions>
        <CardAction icon={Info} label={`Open ${product.name}`} primary to={`/products/${product.id}`} />
      </CardActions>
    </BaseCard>
  );
}
