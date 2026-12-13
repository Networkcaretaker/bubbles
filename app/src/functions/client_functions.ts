import type { Client, ClientStatus, ClientType, JobType, PaymentDay, PaymentTerms } from '../types/client_interface';
import type { Contact, ContactLinkKind, ContactRole, VendorContactRole } from '../types/contact_interface';
import type { ClientJob, ClientJobStatus, InspectionLevel } from '../types/client_job_interface';
import type { BadgeTone } from '../components/ui/Badge';
import { labelFrom, plural } from './shared_functions';

// Labels for dropdowns, filters and badges

export const CLIENT_STATUS_OPTIONS: { value: ClientStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'prospect', label: 'Prospect' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'suspended', label: 'Suspended' },
];

export const CLIENT_STATUS_TONES: Record<ClientStatus, BadgeTone> = {
  active: 'success',
  prospect: 'accent',
  inactive: 'muted',
  suspended: 'danger',
};

export const CLIENT_TYPE_OPTIONS: { value: ClientType; label: string }[] = [
  { value: 'residential', label: 'Residential' },
  { value: 'individual', label: 'Individual' },
  { value: 'private-yacht', label: 'Private Yacht' },
  { value: 'yacht-charters', label: 'Yacht Charters' },
  { value: 'yacht-cleaning', label: 'Yacht Cleaning' },
  { value: 'yacht-maintenance', label: 'Yacht Maintenance' },
  { value: 'property-management', label: 'Property Management' },
  { value: 'hotel-resort', label: 'Hotel / Resort' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'sport-club', label: 'Sport Club' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'other', label: 'Other' },
];

// An emoji per client type, for big choice buttons (e.g. the Add client wizard), like the Client Job types have
export const CLIENT_TYPE_ICONS: Record<ClientType, string> = {
  residential: '🏠',
  individual: '👤',
  'private-yacht': '🛥️',
  'yacht-charters': '⛵',
  'yacht-cleaning': '🧽',
  'yacht-maintenance': '🔧',
  'property-management': '🏘️',
  'hotel-resort': '🏨',
  restaurant: '🍽️',
  'sport-club': '🏅',
  corporate: '🏢',
  other: '✳️',
};

export const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: 'general', label: '🧺 General' },
  { value: 'residential', label: '🏠 Residential' },
  { value: 'motor-yacht', label: '🚤 Motor Yacht' },
  { value: 'sailing-yacht', label: '⛵️ Sailing Yacht' },
  { value: 'hotel-resort', label: '🏨 Hotel / Resort' },
  { value: 'restaurant', label: '🍴 Restaurant' },
  { value: 'golf-club', label: '⛳️ Golf Club' },
  { value: 'tennis-club', label: '🎾 Tennis Club' },
  { value: 'football-club', label: '⚽️ Football Club' },
  { value: 'mixed-apparel', label: '🧳 Mixed Apparel' },
  { value: 'mens-apparel', label: '👔 Mens Apparel' },
  { value: 'womens-apparel', label: '👗 Womens Apparel' },
];

// The emoji at the start of a job type's label, e.g. 🚤
export const jobTypeEmoji = (jobType: JobType) => JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label.split(' ')[0] ?? '';

export const CONTACT_ROLE_OPTIONS: { value: ContactRole; label: string }[] = [
  { value: 'primary', label: 'Primary' },
  { value: 'billing', label: 'Billing' },
  { value: 'operations', label: 'Operations' },
  { value: 'owner', label: 'Owner' },
  { value: 'captain', label: 'Captain' },
  { value: 'stewardess', label: 'Stewardess' },
  { value: 'property_manager', label: 'Property Manager' },
  { value: 'other', label: 'Other' },
];

export const VENDOR_CONTACT_ROLE_OPTIONS: { value: VendorContactRole; label: string }[] = [
  { value: 'primary', label: 'Primary' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'driver', label: 'Driver' },
  { value: 'other', label: 'Other' },
];

// The role list that fits what the contact is linked to
export const contactRoleOptionsFor = (kind: ContactLinkKind) => (kind === 'client' ? CONTACT_ROLE_OPTIONS : VENDOR_CONTACT_ROLE_OPTIONS);

// What a contact is linked to, or null when it isn't linked
export const contactLinkKind = (contact: Pick<Contact, 'clientId' | 'vendorId' | 'supplierId'>): ContactLinkKind | null =>
  contact.clientId ? 'client' : contact.vendorId ? 'vendor' : contact.supplierId ? 'supplier' : null;

// The id of whoever the contact is linked to, or null
export const contactLinkId = (contact: Pick<Contact, 'clientId' | 'vendorId' | 'supplierId'>) =>
  contact.clientId || contact.vendorId || contact.supplierId || null;

// The page of whoever the contact is linked to, or undefined
export function contactLinkPage(contact: Pick<Contact, 'clientId' | 'vendorId' | 'supplierId'>): string | undefined {
  const kind = contactLinkKind(contact);
  return kind ? `/${kind}s/${contactLinkId(contact)}` : undefined;
}

// The fields that link a contact to one client, vendor or supplier (clearing the others), or to nothing
export const contactLink = (kind: ContactLinkKind | null, id: string | null, role: Contact['role']) => ({
  clientId: kind === 'client' ? id : null,
  vendorId: kind === 'vendor' ? id : null,
  supplierId: kind === 'supplier' ? id : null,
  role: kind && id ? (role ?? 'other') : null,
});

export const INSPECTION_LEVEL_OPTIONS: { value: InspectionLevel; label: string; description: string }[] = [
  { value: 'basic', label: 'Basic', description: 'Very bad stains only' },
  { value: 'standard', label: 'Standard', description: 'Normal stains' },
  { value: 'detailed', label: 'Detailed', description: 'Every stain removed (yacht-style)' },
];

export const inspectionLevelLabel = (value?: InspectionLevel) => labelFrom(INSPECTION_LEVEL_OPTIONS, value);

// "4 days · Standard inspection · bags separate", for list cards ('' when nothing is set)
export function standingSummary(job: Pick<ClientJob, 'turnaroundDays' | 'inspectionLevel' | 'keepBagsSeparate'>): string {
  const parts: string[] = [];
  if (job.turnaroundDays) parts.push(plural(job.turnaroundDays, 'day'));
  if (job.inspectionLevel) parts.push(`${inspectionLevelLabel(job.inspectionLevel)} inspection`);
  if (job.keepBagsSeparate) parts.push('bags separate');
  return parts.join(' · ');
}

// What a new Client Job starts with (James, 2026-11-15). All editable.
export const NEW_CLIENT_JOB_DEFAULTS: Pick<
  ClientJob,
  'turnaroundDays' | 'inspectionLevel' | 'keepBagsSeparate' | 'washProgramOverrides' | 'packingStyle' | 'instructions'
> = {
  turnaroundDays: 4,
  inspectionLevel: 'standard',
  keepBagsSeparate: false,
  washProgramOverrides: [],
  packingStyle: '',
  instructions: '',
};

// ---------- Billing ----------

export const PAYMENT_TERMS_OPTIONS: { value: PaymentTerms; label: string; description: string }[] = [
  { value: 'on-receipt', label: 'On receipt', description: 'They pay each invoice when they get it' },
  { value: 'fixed-date', label: 'Fixed date', description: 'They pay everything outstanding on a set day each month' },
];

const ordinal = (day: number) => {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] ?? 'th';
  return `${day}${suffix}`;
};

// 1st … 28th, then "Last day" (stored as 'last'). Select values are text, so days are '1', '2'…
export const PAYMENT_DAY_OPTIONS: { value: string; label: string }[] = [
  ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) })),
  { value: 'last', label: 'Last day' },
];

export const paymentDayFromText = (value: string): PaymentDay | null => (value === 'last' ? 'last' : value ? Number(value) : null);

// "On receipt", "Fixed date: the 1st of each month", "Fixed date: the last day of each month"
export function formatPaymentTerms(client: Pick<Client, 'paymentTerms' | 'paymentDay'>): string {
  if ((client.paymentTerms ?? 'on-receipt') === 'on-receipt') return 'On receipt';
  if (!client.paymentDay) return 'Fixed date (day not set)';
  return `Fixed date: the ${client.paymentDay === 'last' ? 'last day' : ordinal(client.paymentDay)} of each month`;
}

// Where invoices go: the client's invoice email, else its Billing contact's email, else the client's own email
export function invoiceEmailFor(
  client: Pick<Client, 'invoiceEmail' | 'email'>,
  contacts: Pick<Contact, 'name' | 'email' | 'role'>[],
): { email: string; source: 'invoice' | 'billing-contact' | 'client' | 'none'; contactName?: string } {
  if (client.invoiceEmail) return { email: client.invoiceEmail, source: 'invoice' };
  const billing = contacts.find((contact) => contact.role === 'billing' && contact.email);
  if (billing) return { email: billing.email, source: 'billing-contact', contactName: billing.name };
  if (client.email) return { email: client.email, source: 'client' };
  return { email: '', source: 'none' };
}

// What a new client starts with: pays on receipt, no separate invoice email
export const NEW_CLIENT_DEFAULTS: Pick<Client, 'paymentTerms' | 'paymentDay' | 'invoiceEmail' | 'notes'> = {
  paymentTerms: 'on-receipt',
  paymentDay: null,
  invoiceEmail: '',
  notes: [],
};

export const CLIENT_JOB_STATUS_OPTIONS: { value: ClientJobStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'silent', label: 'Silent' },
  { value: 'pending', label: 'Pending' },
  { value: 'inactive', label: 'Inactive' },
];

// Silent: in use, but no active work order right now. Pending (8h): a new job waiting for its first work order
export const JOB_STATUS_TONES: Record<ClientJobStatus, BadgeTone> = { active: 'success', silent: 'purple', pending: 'accent', inactive: 'muted' };
export const clientJobStatusLabel = (value?: ClientJobStatus) => labelFrom(CLIENT_JOB_STATUS_OPTIONS, value);


export const clientStatusLabel = (value?: ClientStatus) => labelFrom(CLIENT_STATUS_OPTIONS, value);
export const clientTypeLabel = (value?: ClientType) => labelFrom(CLIENT_TYPE_OPTIONS, value);
export const jobTypeLabel = (value?: JobType) => labelFrom(JOB_TYPE_OPTIONS, value);
// Same without the emoji, e.g. "Motor Yacht"
export const jobTypeName = (value?: JobType) => jobTypeLabel(value).replace(/^\S+\s/, '');
export const contactRoleLabel = (value?: Contact['role']) =>
  labelFrom<string>([...CONTACT_ROLE_OPTIONS, ...VENDOR_CONTACT_ROLE_OPTIONS], value);

// Phone number in the form WhatsApp links (wa.me) need: digits only, with the country code. Numbers starting "+" or
// "00" already have one; a Spanish number written without it (9 digits starting 6–9, e.g. "600 123 456") gets 34.
// Anything else is used as written. Undefined when there's no number.
export function whatsappNumber(phone?: string): string | undefined {
  const written = phone?.trim() ?? '';
  const digits = written.replace(/\D/g, '');
  if (!digits) return undefined;
  if (written.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.length === 9 && /^[6-9]/.test(digits)) return `34${digits}`;
  return digits;
}
