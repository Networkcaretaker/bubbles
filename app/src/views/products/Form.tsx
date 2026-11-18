import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ProductStatus, ProductType, ProductUnit } from '../../types/product_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { PRODUCT_TYPE_OPTIONS, PRODUCT_UNIT_OPTIONS } from '../../functions/washing_functions';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';

// ---------- Details: name, type, status, usual unit, brand, supplier (also used to add and copy a product) ----------

export interface ProductDetailsValues {
  name: string;
  type: ProductType;
  status: ProductStatus;
  unit: ProductUnit;
  brand: string;
  supplier: string;
}

interface ProductDetailsFormProps {
  initial: ProductDetailsValues;
  onSubmit: (values: ProductDetailsValues) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

export function ProductDetailsForm({ initial, onSubmit, onCancel, submitLabel = 'Save', submitting }: ProductDetailsFormProps) {
  const [values, setValues] = useState(initial);
  const [nameError, setNameError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError('Enter a name, e.g. Bio detergent');
      return;
    }
    await onSubmit({ ...values, name: values.name.trim(), brand: values.brand.trim(), supplier: values.supplier.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={nameError}>
        <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(nameError)} />
      </Field>
      <FieldRow>
        <Field label="Type">
          <Select options={PRODUCT_TYPE_OPTIONS} value={values.type} onChange={(e) => setValues({ ...values, type: e.target.value as ProductType })} />
        </Field>
        <Field label="Status" hint="Inactive products are kept but can't be added to wash recipes">
          <Select options={STATUS_OPTIONS} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value as ProductStatus })} />
        </Field>
      </FieldRow>
      <Field label="Usual unit" hint="Filled in when it's added to a wash recipe or a step; can be changed there">
        <Select options={PRODUCT_UNIT_OPTIONS} value={values.unit} onChange={(e) => setValues({ ...values, unit: e.target.value as ProductUnit })} />
      </Field>
      <FieldRow>
        <Field label="Brand">
          <Input value={values.brand} onChange={(e) => setValues({ ...values, brand: e.target.value })} />
        </Field>
        <Field label="Supplier">
          <Input value={values.supplier} onChange={(e) => setValues({ ...values, supplier: e.target.value })} />
        </Field>
      </FieldRow>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}
