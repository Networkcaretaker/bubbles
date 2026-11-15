import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Handshake, Mail, MapPin, Pencil, Phone, Trash2, User, WashingMachine, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesForm } from '../../components/forms/NotesForm';
import type { Vendor } from '../../types/vendor_interface';
import { formatAddress } from '../../functions/shared_functions';
import { comingBackLabel, goingOutLabel, vendorPaymentLabel, vendorTypeLabel } from '../../functions/vendor_functions';
import { vendorHooks } from '../../hooks/vendorHooks';
import { serviceHooks } from '../../hooks/catalogHooks';
import { servicesForVendor } from '../../functions/catalog_functions';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { VendorArrangementsForm, VendorContactForm, VendorDetailsForm } from './Form';

type EditingSection = 'details' | 'contact' | 'arrangements' | 'notes' | null;

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const vendorQuery = vendorHooks.useOne(id);
  const vendor = vendorQuery.data;
  const updateVendor = vendorHooks.useUpdate();
  const removeVendor = vendorHooks.useRemove();
  const { data: services = [] } = serviceHooks.useList();
  const [editing, setEditing] = useState<EditingSection>(null);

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
      message: 'This can’t be undone. To stop using them but keep their history, set them to Inactive instead.',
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

  // Pencil / close button for a section's header
  const editButton = (section: Exclude<EditingSection, null>, label: string) => (
    <IconButton
      icon={editing === section ? X : Pencil}
      label={editing === section ? 'Cancel' : label}
      active={editing === section}
      onClick={() => setEditing(editing === section ? null : section)}
    />
  );

  const active = vendor.status === 'active';
  const vendorServices = servicesForVendor(services, vendor.id);
  const notSet = <span className="text-muted-300">Not set</span>;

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
              <span className="text-muted-300">NIF / tax ID:</span> {vendor.taxId || notSet}
            </p>
          </>
        )}
      </Section>

      {/* Contact */}
      <Section title="Contact" actions={editButton('contact', 'Edit contact')}>
        {editing === 'contact' ? (
          <VendorContactForm
            initial={{ contactPerson: vendor.contactPerson ?? '', phone: vendor.phone ?? '', email: vendor.email ?? '', address: vendor.address ?? {} }}
            onSubmit={(values) => save(values, 'Contact saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : (
          <>
            <DetailRow icon={User}>{vendor.contactPerson || 'No contact person'}</DetailRow>
            <DetailRow icon={Phone}>{vendor.phone || 'No phone'}</DetailRow>
            <DetailRow icon={Mail}>{vendor.email || 'No email'}</DetailRow>
            <DetailRow icon={MapPin}>{formatAddress(vendor.address)}</DetailRow>
          </>
        )}
      </Section>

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
              <span className="text-muted-300">Going out:</span> {goingOutLabel(vendor.goingOut) || notSet}
            </p>
            <p>
              <span className="text-muted-300">Coming back:</span> {comingBackLabel(vendor.comingBack) || notSet}
            </p>
            <p>
              <span className="text-muted-300">Turnaround:</span>{' '}
              {vendor.turnaroundDays ? `${vendor.turnaroundDays} day${vendor.turnaroundDays === 1 ? '' : 's'}` : notSet}
            </p>
            <p>
              <span className="text-muted-300">Payment:</span> {vendorPaymentLabel(vendor.paymentMethod) || notSet}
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
            <Link key={service.id} to={`/services/${service.id}`} className="flex items-center gap-2 font-bold hover:text-accent-300">
              <WashingMachine className="h-3 w-3 shrink-0" />
              {service.name}
            </Link>
          ))
        )}
      </Section>

      {/* Notes */}
      <Section title="Notes" actions={editButton('notes', 'Edit notes')}>
        {editing === 'notes' ? (
          <NotesForm
            placeholder="e.g. Closed in August"
            initial={vendor.notes ?? ''}
            onSubmit={(notes) => save({ notes }, 'Notes saved')}
            onCancel={() => setEditing(null)}
            submitting={updateVendor.isPending}
          />
        ) : vendor.notes ? (
          <p className="whitespace-pre-wrap">{vendor.notes}</p>
        ) : (
          <p className="text-muted-300">No notes.</p>
        )}
      </Section>

      <RecordSection timestamp={vendor.timestamp} createdBy={vendor.createdBy} />
    </BasePage>
  );
}
