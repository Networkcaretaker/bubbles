import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { todayString } from '../../functions/quote_functions';
import type { SupplierPrice } from '../../types/stock_interface';

export type PriceValues = Pick<SupplierPrice, 'supplierId' | 'brandId' | 'price' | 'date' | 'note'>;

interface PriceFormProps {
  initial?: Partial<PriceValues>;
  suppliers?: { value: string; label: string }[]; // Leave out when the supplier is fixed (initial.supplierId)
  brands?: { value: string; label: string }[]; // Leave out when the brand is fixed (initial.brandId)
  onSubmit: (values: PriceValues) => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel?: string;
}

// A supplier's price for one pack of a brand, from a day on (James, 2026-12-13). Used on the supplier's page (choose
// the brand) and the product's page (choose the supplier).
export function PriceForm({ initial, suppliers, brands, onSubmit, onCancel, submitting, submitLabel = 'Save' }: PriceFormProps) {
  const [supplierId, setSupplierId] = useState(initial?.supplierId ?? '');
  const [brandId, setBrandId] = useState(initial?.brandId ?? '');
  const [price, setPrice] = useState(initial?.price !== undefined ? String(initial.price) : '');
  const [date, setDate] = useState(initial?.date ?? todayString());
  const [note, setNote] = useState(initial?.note ?? '');
  const [errors, setErrors] = useState<{ supplier?: string; brand?: string; price?: string; date?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(price.replace(',', '.'));
    const found = {
      supplier: supplierId ? undefined : 'Choose the supplier',
      brand: brandId ? undefined : 'Choose the brand',
      price: price.trim() && Number.isFinite(amount) && amount >= 0 ? undefined : 'Enter the price of one pack, e.g. 12.50',
      date: date ? undefined : 'Choose the day',
    };
    setErrors(found);
    if (found.supplier || found.brand || found.price || found.date) return;
    onSubmit({ supplierId, brandId, price: Math.round(amount * 100) / 100, date, note: note.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {suppliers && (
        <Field label="Supplier" required error={errors.supplier}>
          <Select placeholder="Choose…" options={suppliers} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-invalid={Boolean(errors.supplier)} />
        </Field>
      )}
      {brands && (
        <Field label="Product and brand" required error={errors.brand} hint={brands.length ? undefined : 'Add brands on each product’s page first'}>
          <Select placeholder="Choose…" options={brands} value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-invalid={Boolean(errors.brand)} />
        </Field>
      )}
      <FieldRow>
        <Field label="Price per pack (without IVA)" required error={errors.price}>
          <Input inputMode="decimal" placeholder="€" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(errors.price)} />
        </Field>
        <Field label="From" required error={errors.date}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
        </Field>
      </FieldRow>
      <Field label="Note">
        <Input placeholder="e.g. Offer until end of month" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
