
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Handshake, Mail, MapPin, Phone, Trash2, WashingMachine } from 'lucide-react';
import LinkedContactsSection from '../contacts/LinkedContactsSection';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import type { Vendor } from '../../types/vendor_interface';
import { formatAddress, plural } from '../../functions/shared_functions';
import { comingBackLabel, goingOutLabel, vendorPaymentLabel, vendorTypeLabel } from '../../functions/vendor_functions';
import { vendorHooks } from '../../hooks/vendorHooks';
import { serviceHooks } from '../../hooks/catalogHooks';
import { formatPrice, servicesForVendor } from '../../functions/catalog_functions';
import { VendorPricesForm } from './PricesForm';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { VendorArrangementsForm, VendorContactForm, VendorDetailsForm } from './Form';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import VendorOutsourcingSection from '../outsourcing/VendorOutsourcingSection';

type EditingSection = 'details' | 'contact' | 'arrangements' | 'prices';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const vendorQuery = vendorHooks.useOne(id);
  const vendor = vendorQuery.data;
  const updateVendor = vendorHooks.useUpdate();
  const removeVendor = vendorHooks.useRemove();
  const { data: services = [] } = serviceHooks.useList();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to vendors" onClick={() => navigate('/vendors')} />;

  if (vendorQuery.isLoading) {
    return (
      <BasePage title="Vendor" icon={Handshake} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (vendorQuery.error || !vendor) {
    return (
      <BasePage title="Vendor" icon={Handshake} actions={backButton}>
        <ErrorState message={vendorQuery.error?.message ?? 'Vendor not found.'} onRetry={() => vendorQuery.refetch()} />
      </BasePage>
    );
  }

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<Vendor, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateVendor.mutateAsync({ id: vendor.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${vendor.name}?`,
      message: 'This can’t be undone. Their contacts are kept but unlinked. To stop using them but keep their history, set them to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeVendor.mutateAsync(vendor.id);
    } catch {
      return;
    }
    toast.success(`${vendor.name} deleted`);
    navigate('/vendors');
  };

  const active = vendor.status === 'active';
  const vendorServices = servicesForVendor(services, vendor.id);

  return (
    <BasePage
      title={vendor.name}
      icon={Handshake}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete vendor" onClick={handleDelete} disabled={removeVendor.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={vendor.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{vendor.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{vendorTypeLabel(vendor.type)}</p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <VendorDetailsForm
            initial={{ name: vendor.name, type: vendor.type, status: vendor.status, taxId: vendor.taxId ?? '' }}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Type:</span> {vendorTypeLabel(vendor.type)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
            </p>
            <p>
              <span className="text-muted-300">NIF / tax ID:</span> {vendor.taxId || <NotSet />}
            </p>
          </>
        )}
      </Section>

      {/* The company's own phone, email and address */}
      <Section title="Contact info" actions={editButton('contact', 'Edit contact info')}>
        {editing === 'contact' ? (
          <VendorContactForm
            initial={{ phone: vendor.phone ?? '', email: vendor.email ?? '', address: vendor.address ?? {} }}
            onSubmit={(values) => save(values, 'Contact info saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : (
          <>
            <DetailRow icon={Phone}>{vendor.phone || 'No phone'}</DetailRow>
            <DetailRow icon={Mail}>{vendor.email || 'No email'}</DetailRow>
            <DetailRow icon={MapPin}>{formatAddress(vendor.address)}</DetailRow>
          </>
        )}
      </Section>

      {/* People at the vendor */}
      <LinkedContactsSection kind="vendor" owner={vendor} />

      {/* Usual arrangements */}
      <Section title="Usual arrangements" actions={editButton('arrangements', 'Edit arrangements')}>
        {editing === 'arrangements' ? (
          <VendorArrangementsForm
            initial={{
              goingOut: vendor.goingOut ?? null,
              comingBack: vendor.comingBack ?? null,
              turnaroundDays: vendor.turnaroundDays ?? null,
              paymentMethod: vendor.paymentMethod ?? null,
            }}
            onSubmit={(values) => save(values, 'Arrangements saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Going out:</span> {goingOutLabel(vendor.goingOut) || <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Coming back:</span> {comingBackLabel(vendor.comingBack) || <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Turnaround:</span>{' '}
              {vendor.turnaroundDays ? plural(vendor.turnaroundDays, 'day') : <NotSet />}
            </p>
            <p>
              <span className="text-muted-300">Payment:</span> {vendorPaymentLabel(vendor.paymentMethod) || <NotSet />}
            </p>
          </>
        )}
        <p className="pt-1 text-muted-300">These fill in each outsourcing record and can be changed there.</p>
      </Section>

      {/* Services sent to this vendor by default */}
      <Section title={`Services${vendorServices.length ? ` (${vendorServices.length})` : ''}`}>
        {vendorServices.length === 0 ? (
          <p className="text-muted-300">No service uses this vendor yet. Set it under "Done by" on an outsourced service.</p>
        ) : (
          vendorServices.map((service) => (
            <Link key={service.id} to={`/services/${service.id}`} className="flex items-center gap-2 hover:text-accent-300">
              <WashingMachine className="h-3 w-3 shrink-0" />
              <span className="min-w-0 flex-1 truncate font-bold">{service.name}</span>
              {/* Its turnaround with this vendor (James, 2026-12-07), else the vendor's usual */}
              <span className="shrink-0 text-accent-300">
                {service.vendorTurnaroundDays ? plural(service.vendorTurnaroundDays, 'day') : vendor.turnaroundDays ? `${plural(vendor.turnaroundDays, 'day')} (usual)` : ''}
              </span>
            </Link>
          ))
        )}
      </Section>

      {/* What they charge us: fills in the expected cost of what we send */}
      <Section title="Prices (what they charge us)" actions={editButton('prices', 'Edit prices')}>
        {editing === 'prices' ? (
          <VendorPricesForm
            initial={vendor.prices ?? []}
            services={services}
            onSubmit={(prices) => save({ prices }, 'Prices saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : !(vendor.prices ?? []).length ? (
          <p className="text-muted-300">No prices yet. With them, what we send here shows its expected cost.</p>
        ) : (
          (vendor.prices ?? []).map((price) => (
            <div key={`${price.serviceId}|${price.unit}`} className="flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3">
              <span className="min-w-0 truncate font-bold">{services.find((service) => service.id === price.serviceId)?.name ?? 'Deleted service'}</span>
              <span className="shrink-0 text-accent-300">{formatPrice(price.cost, price.unit)}</span>
            </div>
          ))
        )}
      </Section>

      {/* What's with them now, and everything sent before */}
      <VendorOutsourcingSection vendorId={vendor.id} />

      <NotesSection collection="vendors" record={vendor} placeholder="e.g. Closed in August" />

      <RecordSection timestamp={vendor.timestamp} createdBy={vendor.createdBy} updatedBy={vendor.updatedBy} />
    </BasePage>
  );
}
