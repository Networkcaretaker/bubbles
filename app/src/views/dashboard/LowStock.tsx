import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useStock } from '../../hooks/stockHooks';
import { formatStock } from '../../functions/stock_functions';

// Products at or under their reorder level (James, 2026-12-13): real data, shown only when there are some
export function LowStock() {
  const stock = useStock();
  const low = stock.products.filter((product) => stock.byProduct.get(product.id)?.low && product.status !== 'inactive').sort((a, b) => a.name.localeCompare(b.name));
  if (!low.length) return null;
  return (
    <section className="rounded-xl border border-warning-400/60 bg-warning-500/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 text-sm font-medium text-warning-300">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Low stock
        </h2>
        <Link to="/stock" className="flex items-center gap-1 text-xs text-accent-200 hover:text-white">
          Stock <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <ul className="mt-1 space-y-0.5 text-sm">
        {low.map((product) => {
          const mine = stock.byProduct.get(product.id);
          return (
            <li key={product.id}>
              <Link to={`/products/${product.id}`} className="hover:text-accent-300">
                <span className="font-bold text-white">{product.name}</span>{' '}
                <span className="text-accent-100">
                  {mine ? formatStock(mine.total, mine.unit) : ''}
                  {mine?.daysLeft !== null && mine?.daysLeft !== undefined && ` · about ${mine.daysLeft} days left`}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
