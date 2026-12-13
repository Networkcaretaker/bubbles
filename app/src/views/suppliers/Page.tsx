import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Globe, Mail, MapPin, Phone, Store, Trash2 } from 'lucide-react';
import LinkedContactsSection from '../contacts/LinkedContactsSection';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import type { Supplier } from '../../types/supplier_interface';
import { formatAddress } from '../../functions/shared_functions';
import { vendorPaymentLabel } from '../../functions/vendor_functions';
import { formatSupplierUsual, supplierBuyingLabel, websiteHref } from '../../functions/supplier_functions';
import { supplierHooks } from '../../hooks/supplierHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { SupplierContactForm, SupplierDetailsForm, SupplierUsualForm } from './Form';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { PricesSection } from './PricesSection';
import { DeliveriesSection } from './DeliveriesSection';

type EditingSection = 'details' | 'contact' | 'usual';

// A supplier: where we buy products (James, 2026-12-13), with its prices for brands of our products.
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const supplierQuery = supplierHooks.useOne(id);
  const supplier = supplierQuery.data;
  const updateSupplier = supplierHooks.useUpdate();
  const removeSupplier = supplierHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to suppliers" onClick={() => navigate('/suppliers')} />;

  if (supplierQuery.isLoading) {
    return (
      <BasePage title="Supplier" icon={Store} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (supplierQuery.error || !supplier) {
    return (
      <BasePage title="Supplier" icon={Store} actions={backButton}>
        <ErrorState message={supplierQuery.error?.message ?? 'Supplier not found.'} onRetry={() => supplierQuery.refetch()} />
      </BasePage>
    );
  }

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<Supplier, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateSupplier.mutateAsync({ id: supplier.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${supplier.name}?`,
      message: 'This can’t be undone. Their contacts are kept but unlinked. To stop using them but keep their history, set them to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeSupplier.mutateAsync(supplier.id);
    } catch {
      return;
    }
    toast.success(`${supplier.name} deleted`);
    navigate('/suppliers');
  };

  const active = supplier.status === 'active';

  return (
    <BasePage
      title={supplier.name}
      icon={Store}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete supplier" onClick={handleDelete} disabled={removeSupplier.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={supplier.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{supplier.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{formatSupplierUsual(supplier) || 'Supplier'}</p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <SupplierDetailsForm
            initial={{ name: supplier.name, status: supplier.status, taxId: supplier.taxId ?? '' }}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSupplier.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
            </p>
            <p>
              <span className="text-muted-300">NIF / tax ID:</span> {supplier.taxId || <NotSet />}
            </p>
          </>
        )}
      </Section>

      {/* The company's own phone, email, website and address */}
      <Section title="Contact info" actions={editButton('contact', 'Edit contact info')}>
        {editing === 'contact' ? (
          <SupplierContactForm
            initial={{ phone: supplier.phone ?? '', email: supplier.email ?? '', website: supplier.website ?? '', address: supplier.address ?? {} }}
            onSubmit={(values) => save(values, 'Contact info saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSupplier.isPending}
          />
        ) : (
          <>
            <DetailRow icon={Phone}>{supplier.phone || 'No phone'}</DetailRow>
            <DetailRow icon={Mail}>{supplier.email || 'No email'}</DetailRow>
            <DetailRow icon={Globe}>
              {supplier.website ? (
                <a href={websiteHref(supplier.website)} target="_blank" rel="noopener noreferrer" className="hover:text-accent-300">
                  {supplier.website}
                </a>
              ) : (
                'No website'
              )}
            </DetailRow>
            <DetailRow icon={MapPin}>{formatAddress(supplier.address)}</DetailRow>
          </>
        )}
      </Section>

      {/* People at the supplier, e.g. the sales rep of a company that delivers */}
      <LinkedContactsSection kind="supplier" owner={supplier} />

      {/* How we usually buy and pay */}
      <Section title="Usually" actions={editButton('usual', 'Edit how we buy')}>
        {editing === 'usual' ? (
          <SupplierUsualForm
            initial={{ buying: supplier.buying ?? null, paymentMethod: supplier.paymentMethod ?? null }}
            onSubmit={(values) => save(values, 'Saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSupplier.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">How we buy:</span> {supplierBuyingLabel(supplier.buying) || <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Payment:</span> {vendorPaymentLabel(supplier.paymentMethod) || <NotSet />}
            </p>
          </>
        )}
      </Section>

      {/* What they charge, with the history */}
      <PricesSection supplier={supplier} />

      {/* What came in from them */}
      <DeliveriesSection supplier={supplier} />

      <NotesSection collection="suppliers" record={supplier} placeholder="e.g. Order by Wednesday for Friday delivery" />

      <RecordSection timestamp={supplier.timestamp} createdBy={supplier.createdBy} updatedBy={supplier.updatedBy} />
    </BasePage>
  );
}
