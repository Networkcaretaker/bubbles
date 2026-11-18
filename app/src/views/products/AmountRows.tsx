import { Plus, Trash2 } from 'lucide-react';
import type { Product } from '../../types/product_interface';
import { Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { DEFAULT_PRODUCT_UNIT, PRODUCT_UNIT_OPTIONS } from '../../functions/washing_functions';
import type { AmountRow } from '../../functions/washing_functions';

interface AmountRowsProps {
  rows: AmountRow[];
  onChange: (rows: AmountRow[]) => void;
  products: Product[];
  amountLabel?: string; // e.g. "per load", shown as "Amounts are per load."
}

// Product + amount + unit lines, used by wash recipes (per load) and wash / treatment steps (what was used).
// Choosing a product fills in its usual unit, which can still be changed.
export function AmountRows({ rows, onChange, products, amountLabel }: AmountRowsProps) {
  // Active products, plus any inactive one already on a row so it still shows
  const options = products
    .filter((product) => product.status === 'active' || rows.some((row) => row.productId === product.id))
    .map((product) => ({ value: product.id, label: product.status === 'active' ? product.name : `${product.name} (inactive)` }));

  const update = (index: number, changes: Partial<AmountRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  return (
    <div className="space-y-2">
      {options.length === 0 && <p className="text-sm text-muted-300">Add products under Setup → Products first.</p>}
      {rows.length > 0 && amountLabel && <p className="text-xs text-muted-300">Amounts are {amountLabel}.</p>}
      {rows.map((row, index) => (
        // Phones: product on its own line, amount + unit underneath. Wider screens: one line.
        <div key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Select
            className="min-w-0 basis-full sm:basis-0 sm:flex-[2]"
            placeholder="Choose…"
            options={options}
            value={row.productId}
            onChange={(e) => {
              const product = products.find((p) => p.id === e.target.value);
              update(index, { productId: e.target.value, unit: product?.unit ?? row.unit });
            }}
            aria-label="Product"
          />
          <Input className="min-w-0 flex-1 sm:!w-24 sm:flex-none" inputMode="decimal" placeholder="Amount" value={row.amount} onChange={(e) => update(index, { amount: e.target.value })} aria-label="Amount" />
          <Select className="min-w-0 flex-1 sm:!w-32 sm:flex-none" options={PRODUCT_UNIT_OPTIONS} value={row.unit} onChange={(e) => update(index, { unit: e.target.value as AmountRow['unit'] })} aria-label="Unit" />
          <IconButton icon={Trash2} label="Remove product" onClick={() => onChange(rows.filter((_, i) => i !== index))} />
        </div>
      ))}
      <Button variant="secondary" icon={Plus} onClick={() => onChange([...rows, { productId: '', amount: '', unit: DEFAULT_PRODUCT_UNIT }])} disabled={options.length === 0}>
        Add product
      </Button>
    </div>
  );
}
