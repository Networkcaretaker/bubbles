import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Droplets, FlaskConical, Trash2, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { BrandsSection } from './BrandsSection';
import { productBrandHooks } from '../../hooks/stockHooks';
import { StockSection } from './StockSection';
import { NotesSection } from '../../components/notes/NotesSection';
import type { Product } from '../../types/product_interface';
import { DEFAULT_PRODUCT_UNIT, productTypeLabel, productUnitLabel, programsUsingProduct } from '../../functions/washing_functions';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { ProductDetailsForm } from './Form';
import type { ProductDetailsValues } from './Form';
import { useSectionEditing } from '../../hooks/useSectionEditing';

type EditingSection = 'details';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const productQuery = productHooks.useOne(id);
  const product = productQuery.data;
  const { data: programs = [] } = washProgramHooks.useList();
  const updateProduct = productHooks.useUpdate();
  const removeProduct = productHooks.useRemove();
  const createProduct = productHooks.useCreate();
  const { data: allBrands = [] } = productBrandHooks.useList();
  const createBrand = productBrandHooks.useCreate();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();
  const [copying, setCopying] = useState(false);

  const backButton = <IconButton icon={ArrowLeft} label="Back to products" onClick={() => navigate('/products')} />;

  if (productQuery.isLoading) {
    return (
      <BasePage title="Product" icon={FlaskConical} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (productQuery.error || !product) {
    return (
      <BasePage title="Product" icon={FlaskConical} actions={backButton}>
        <ErrorState message={productQuery.error?.message ?? 'Product not found.'} onRetry={() => productQuery.refetch()} />
      </BasePage>
    );
  }

  const usedBy = programsUsingProduct(programs, product.id);

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<Product, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateProduct.mutateAsync({ id: product.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${product.name}?`,
      message: 'This can’t be undone. To stop using it but keep its history, set it to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeProduct.mutateAsync(product.id);
    } catch {
      return; // e.g. still used by a wash recipe; the message is shown automatically
    }
    toast.success(`${product.name} deleted`);
    navigate('/products');
  };

  const detailsInitial: ProductDetailsValues = {
    name: product.name,
    type: product.type,
    status: product.status,
    unit: product.unit ?? DEFAULT_PRODUCT_UNIT,
  };

  // Copy: a new product with these details (editable). Notes stay with the original.
  const brandsToCopy = allBrands.filter((brand) => brand.productId === product.id);
  const handleCopy = async (details: ProductDetailsValues) => {
    let created;
    try {
      created = await createProduct.mutateAsync({ ...details, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    // Its brands come too (James, 2026-12-13), not their prices or stock
    let copied = 0;
    for (const brand of brandsToCopy) {
      try {
        await createBrand.mutateAsync({ productId: created.id, brand: brand.brand, pack: brand.pack, packSize: brand.packSize, unit: brand.unit, barcode: brand.barcode, status: brand.status });
        copied += 1;
      } catch {
        // The error message is shown automatically; carry on with the others
      }
    }
    toast.success(`${details.name} created from ${product.name}${copied ? ` with ${copied === 1 ? 'its brand' : `${copied} brands`}` : ''}`);
    setCopying(false);
    setEditing(null);
    navigate(`/products/${created.id}`);
  };

  if (copying) {
    return (
      <BasePage title={`Copy of ${product.name}`} icon={FlaskConical} actions={<IconButton icon={X} label="Cancel copy" active onClick={() => setCopying(false)} />}>
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New product</p>
            <p className="text-xs text-accent-200">Copies the details below from {product.name}{brandsToCopy.length ? `, and its ${brandsToCopy.length === 1 ? 'brand' : `${brandsToCopy.length} brands`}` : ''}. Notes, prices and stock aren't copied.</p>
            <ProductDetailsForm
              initial={{ ...detailsInitial, name: `${product.name} (copy)` }}
              onSubmit={handleCopy}
              onCancel={() => setCopying(false)}
              submitLabel="Create copy"
              submitting={createProduct.isPending || createBrand.isPending}
            />
          </div>
        </Panel>
      </BasePage>
    );
  }

  const active = product.status === 'active';

  return (
    <BasePage
      title={product.name}
      icon={FlaskConical}
      actions={
        <>
          <IconButton icon={Copy} label="Copy product" onClick={() => setCopying(true)} />
          <IconButton icon={Trash2} label="Delete product" onClick={handleDelete} disabled={removeProduct.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={product.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{product.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">
              {productTypeLabel(product.type)}
            </p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <ProductDetailsForm
            initial={detailsInitial}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateProduct.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Type:</span> {productTypeLabel(product.type)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
            </p>
            <p>
              <span className="text-muted-300">Usual unit:</span> {product.unit ? productUnitLabel(product.unit) : <NotSet />}
            </p>
          </>
        )}
      </Section>

      {/* How much is left, and of which deliveries */}
      <StockSection product={product} />

      {/* The brands and packs we buy, with supplier prices */}
      <BrandsSection product={product} />

      {/* Notes */}
      <NotesSection collection="products" record={product} placeholder="e.g. Not for wool" />

      {/* Wash recipes that use it */}
      <Section title={`Wash recipes${usedBy.length ? ` (${usedBy.length})` : ''}`}>
        {usedBy.length === 0 ? (
          <p className="text-muted-300">Not used in any wash recipe yet.</p>
        ) : (
          usedBy.map((program) => (
            <Link key={program.id} to={`/wash-programs/${program.id}`} className="flex items-center gap-2 font-bold hover:text-accent-300">
              <Droplets className="h-3 w-3 shrink-0" />
              {program.name}
            </Link>
          ))
        )}
      </Section>

      <RecordSection timestamp={product.timestamp} createdBy={product.createdBy} updatedBy={product.updatedBy} />
    </BasePage>
  );
}
