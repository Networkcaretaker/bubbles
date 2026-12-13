import { CalendarClock, Info, Layers, ShoppingCart, TriangleAlert } from 'lucide-react';
import type { Product } from '../../types/product_interface';
import type { ProductBrand } from '../../types/stock_interface';
import type { ProductStock } from '../../functions/stock_functions';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { formatEuro } from '../../functions/catalog_functions';
import { formatStock, leftByBrand } from '../../functions/stock_functions';

interface CardProps {
  product: Product;
  stock: ProductStock | undefined;
  brands: ProductBrand[];
  expanded: boolean;
  onToggle: () => void;
  onAddToList: () => void;
}

// A product on the Stock page (James, 2026-12-13): its stock in the subtitle; open, what's left of each pack, days
// left and value, and a button to add it to a shopping list
export default function Card({ product, stock, brands, expanded, onToggle, onAddToList }: CardProps) {
  const tracked = Boolean(stock?.tracked);
  return (
    <BaseCard
      title={product.name}
      subtitle={tracked && stock ? formatStock(stock.total, stock.unit) : 'Not counted yet'}
      avatar={<Avatar name={product.name} />}
      badge={stock?.low ? <Badge tone="warning">Low</Badge> : undefined}
      expanded={expanded}
      onToggle={onToggle}
    >
      {tracked && stock ? (
        <CardSection title="On the shelf">
          {leftByBrand(stock, brands).map((entry) => (
            <DetailRow key={entry.brandId} icon={Layers}>
              {entry.name}: {formatStock(entry.left, stock.unit)}
            </DetailRow>
          ))}
          {leftByBrand(stock, brands).length === 0 && <p className="text-muted-300">Nothing left.</p>}
          {(stock.daysLeft !== null || (stock.value !== null && stock.value > 0)) && (
            <DetailRow icon={CalendarClock}>
              {[stock.daysLeft !== null && `About ${stock.daysLeft} days left`, stock.value !== null && stock.value > 0 && `worth ${formatEuro(stock.value)}`].filter(Boolean).join(' · ')}
            </DetailRow>
          )}
          {stock.total < 0 && <DetailRow icon={TriangleAlert}>More used than recorded: time for a stock take</DetailRow>}
          {stock.skipped.length > 0 && (
            <DetailRow icon={TriangleAlert}>{stock.skipped.length === 1 ? '1 wash' : `${stock.skipped.length} washes`} with no amount or another unit: not counted</DetailRow>
          )}
        </CardSection>
      ) : (
        <CardSection>
          <p className="text-muted-300">Not counted yet. A stock take or a delivery starts its stock.</p>
        </CardSection>
      )}
      <CardActions>
        <CardAction icon={ShoppingCart} label={`Add ${product.name} to the shopping list`} onClick={onAddToList} />
        <CardAction icon={Info} label={`Open ${product.name}`} primary to={`/products/${product.id}`} />
      </CardActions>
    </BaseCard>
  );
}
