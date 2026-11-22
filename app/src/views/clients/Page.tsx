
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarClock, FileText, Mail, MapPin, Phone, Receipt, Trash2 } from 'lucide-react';
import { BillingForm } from './BillingForms';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { CardAction, CardActions, DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { WhatsApp } from '../../components/ui/IconSets';
import type { Client } from '../../types/client_interface';
import {
  CLIENT_STATUS_TONES,
  clientStatusLabel,
  clientTypeLabel,
  formatPaymentTerms,
  invoiceEmailFor,
  whatsappNumber,
} from '../../functions/client_functions';
import { formatAddress } from '../../functions/shared_functions';
import { clientHooks, clientJobHooks, contactHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { ContactInfoForm, DetailsForm } from './Form';
import LinkedContactsSection from '../contacts/LinkedContactsSection';
import ClientJobsSection from './ClientJobsSection';
import LinkedWorkOrdersSection from '../work-orders/LinkedWorkOrdersSection';
import InvoicesSection from './InvoicesSection';
import { NotesSection } from '../../components/notes/NotesSection';
import { useSectionEditing } from '../../hooks/useSectionEditing';

type EditingSection = 'details' | 'contactInfo' | 'billing';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const clientQuery = clientHooks.useOne(id);
  const client = clientQuery.data;
  const { data: linkedContacts = [] } = contactHooks.useForClient(id);
  const { data: linkedJobs = [] } = clientJobHooks.useForClient(id);
  const updateClient = clientHooks.useUpdate();
  const removeClient = clientHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<EditingSection>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to clients" onClick={() => navigate('/clients')} />;

  if (clientQuery.isLoading) {
    return (
      <BasePage title="Client" icon={Building2} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (clientQuery.error || !client) {
    return (
      <BasePage title="Client" icon={Building2} actions={backButton}>
        <ErrorState message={clientQuery.error?.message ?? 'Client not found.'} onRetry={() => clientQuery.refetch()} />
      </BasePage>
    );
  }

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<Client, 'id' | 'timestamp'>>, message: string) => {
    try {
      await updateClient.mutateAsync({ id: client.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const contactCount = linkedContacts.length;
    const jobCount = linkedJobs.length;
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const confirmed = await confirmDialog({
      title: `Delete ${client.name}?`,
      message:
        (jobCount > 0 ? `Its ${plural(jobCount, 'client job')} will be deleted too. ` : '') +
        (contactCount > 0 ? `Its ${plural(contactCount, 'contact')} will be kept but unlinked. ` : '') +
        'This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeClient.mutateAsync(client.id);
    } catch {
      return;
    }
    toast.success(`${client.name} deleted`);
    navigate('/clients');
  };

  const whatsapp = whatsappNumber(client.phone);
  const invoiceTo = invoiceEmailFor(client, linkedContacts);

  return (
    <BasePage
      title={client.name}
      icon={Building2}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete client" onClick={handleDelete} disabled={removeClient.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Avatar name={client.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold text-white">{client.name}</p>
              <p className="truncate text-xs font-medium text-accent-300">{clientTypeLabel(client.clientType)}</p>
            </div>
            <Badge tone={CLIENT_STATUS_TONES[client.status]}>{clientStatusLabel(client.status)}</Badge>
          </div>
          {(client.phone || client.email) && (
            <CardActions>
              {client.phone && <CardAction icon={Phone} label={`Call ${client.name}`} href={`tel:${client.phone}`} />}
              {client.email && <CardAction icon={Mail} label={`Email ${client.name}`} href={`mailto:${client.email}`} />}
              {whatsapp && <CardAction icon={WhatsApp} label={`WhatsApp ${client.name}`} href={`https://wa.me/${whatsapp}`} />}
            </CardActions>
          )}
        </div>
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <DetailsForm
            initial={{ name: client.name, clientType: client.clientType, status: client.status }}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateClient.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Type:</span> {clientTypeLabel(client.clientType)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {clientStatusLabel(client.status)}
            </p>
          </>
        )}
      </Section>

      {/* Contact info */}
      <Section title="Contact info" actions={editButton('contactInfo', 'Edit contact info')}>
        {editing === 'contactInfo' ? (
          <ContactInfoForm
            initial={{ phone: client.phone ?? '', email: client.email ?? '', address: client.address ?? {} }}
            onSubmit={(values) => save(values, 'Contact info saved')}
            onCancel={() => setEditing(null)}
            submitting={updateClient.isPending}
          />
        ) : (
          <>
            <DetailRow icon={Phone}>{client.phone || 'No phone number'}</DetailRow>
            <DetailRow icon={Mail}>{client.email || 'No email'}</DetailRow>
            <DetailRow icon={MapPin}>{formatAddress(client.address)}</DetailRow>
          </>
        )}
      </Section>

      {/* Billing: payment terms and where invoices go */}
      <Section title="Billing" actions={editButton('billing', 'Edit billing')}>
        {editing === 'billing' ? (
          <BillingForm
            initial={{
              paymentTerms: client.paymentTerms ?? 'on-receipt',
              paymentDay: client.paymentDay ?? null,
              invoiceEmail: client.invoiceEmail ?? '',
              taxId: client.taxId ?? '',
              invoiceName: client.invoiceName ?? '',
            }}
            fallbackHint={
              invoiceTo.source === 'billing-contact'
                ? `Leave empty to use ${invoiceTo.contactName}'s email (Billing contact)`
                : 'Leave empty to use the Billing contact’s email, else the client’s email'
            }
            onSubmit={(values) => save(values, 'Billing saved')}
            onCancel={() => setEditing(null)}
            submitting={updateClient.isPending}
          />
        ) : (
          <>
            <DetailRow icon={CalendarClock}>{formatPaymentTerms(client)}</DetailRow>
            <DetailRow icon={FileText}>
              {client.taxId ? <>Tax number {client.taxId}</> : <NotSet>No tax number (needed for a full invoice)</NotSet>}
              {client.invoiceName && <span className="text-muted-300"> · invoiced as {client.invoiceName}</span>}
            </DetailRow>
            <DetailRow icon={Receipt}>
              {invoiceTo.email ? (
                <>
                  Invoices to {invoiceTo.email}
                  {invoiceTo.source === 'billing-contact' && <span className="text-muted-300"> ({invoiceTo.contactName}, Billing contact)</span>}
                  {invoiceTo.source === 'client' && <span className="text-muted-300"> (client’s email)</span>}
                </>
              ) : (
                <NotSet>No email for invoices yet</NotSet>
              )}
            </DetailRow>
          </>
        )}
      </Section>

      {/* Contacts */}
      <LinkedContactsSection kind="client" owner={client} />

      {/* Client Jobs */}
      <ClientJobsSection client={client} />

      {/* Work orders across all the client's jobs */}
      <LinkedWorkOrdersSection kind="client" client={client} />

      {/* What they owe, credit and payments (Phase 10b) */}
      <InvoicesSection client={client} />

      {/* Notes */}
      <NotesSection collection="clients" record={client} placeholder="e.g. Prefers WhatsApp to email" />

      {/* Record */}
      <RecordSection timestamp={client.timestamp} createdBy={client.createdBy} updatedBy={client.updatedBy} />
    </BasePage>
  );
}
