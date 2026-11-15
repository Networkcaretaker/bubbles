import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Contact, ContactLinkKind } from '../../types/contact_interface';
import type { Client } from '../../types/client_interface';
import type { Vendor } from '../../types/vendor_interface';
import type { Address } from '../../types/shared_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import { contactLink, contactLinkKind, contactRoleOptionsFor } from '../../functions/client_functions';
import type { SectionFormProps } from '../../components/ui/Form';
import { isValidEmail } from '../../functions/shared_functions';

export interface ContactLinkValues {
  clientId: string | null;
  vendorId: string | null;
  role: Contact['role'];
}

export interface ContactFormValues extends ContactLinkValues {
  name: string;
  email: string;
  phone: string;
  address: Address;
}

const LINK_KIND_OPTIONS: { value: ContactLinkKind; label: string }[] = [
  { value: 'client', label: 'Client' },
  { value: 'vendor', label: 'Vendor' },
];

// Linked to (none / client / vendor) → which one → role there. Used by both contact forms.
function LinkFields({ kind, setKind, linkId, setLinkId, role, setRole, clients, vendors }: {
  kind: ContactLinkKind | '';
  setKind: (kind: ContactLinkKind | '') => void;
  linkId: string;
  setLinkId: (id: string) => void;
  role: string;
  setRole: (role: string) => void;
  clients: Client[];
  vendors: Vendor[];
}) {
  const choices = kind === 'client' ? clients : kind === 'vendor' ? vendors : [];
  return (
    <>
      <FieldRow>
        <Field label="Linked to">
          <Select
            placeholder="Nobody"
            options={LINK_KIND_OPTIONS}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as ContactLinkKind | '');
              setLinkId('');
              setRole('');
            }}
          />
        </Field>
        {kind && (
          <Field label={kind === 'client' ? 'Client' : 'Vendor'}>
            <Select
              placeholder="Choose…"
              options={choices.map((choice) => ({ value: choice.id, label: choice.name }))}
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
            />
          </Field>
        )}
      </FieldRow>
      {kind && (
        <Field label={`Role at ${kind}`}>
          <Select placeholder="Choose…" options={contactRoleOptionsFor(kind)} value={role} onChange={(e) => setRole(e.target.value)} disabled={!linkId} />
        </Field>
      )}
    </>
  );
}

interface FormProps {
  initial?: Partial<Contact>;
  clients?: Client[]; // With vendors: show "Linked to". Leave both out when the link is fixed.
  vendors?: Vendor[];
  fixedLink?: { kind: ContactLinkKind; id: string }; // Link to this client or vendor without asking (only the role)
  onSubmit: (values: ContactFormValues) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

// New contact
export default function Form({ initial, clients, vendors, fixedLink, onSubmit, onCancel, submitLabel = 'Save', submitting = false }: FormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [address, setAddress] = useState<Address>(initial?.address ?? {});
  const [kind, setKind] = useState<ContactLinkKind | ''>(fixedLink?.kind ?? (initial ? (contactLinkKind(initial) ?? '') : ''));
  const [linkId, setLinkId] = useState(fixedLink?.id ?? initial?.clientId ?? initial?.vendorId ?? '');
  const [role, setRole] = useState<string>(initial?.role ?? '');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = 'Enter a name';
    if (email.trim() && !isValidEmail(email.trim())) found.email = 'Enter a valid email address';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    await onSubmit({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address,
      // A role only makes sense when linked to someone
      ...contactLink(kind && linkId ? kind : null, linkId || null, (role || null) as Contact['role']),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={errors.name}>
        <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
      </Field>

      <FieldRow>
        <Field label="Email" error={errors.email}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Phone">
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
      </FieldRow>

      {fixedLink ? (
        <Field label={`Role at ${fixedLink.kind}`}>
          <Select placeholder="Choose…" options={contactRoleOptionsFor(fixedLink.kind)} value={role} onChange={(e) => setRole(e.target.value)} />
        </Field>
      ) : (
        (clients || vendors) && (
          <LinkFields
            kind={kind}
            setKind={setKind}
            linkId={linkId}
            setLinkId={setLinkId}
            role={role}
            setRole={setRole}
            clients={clients ?? []}
            vendors={vendors ?? []}
          />
        )
      )}

      <AddressFields value={address} onChange={setAddress} />

      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} />
    </form>
  );
}

// ---------- Contact page section forms ----------

// "Linked to" section: nobody, a client or a vendor, and the contact's role there
export function ContactLinkForm({ initial, clients, vendors, onSubmit, onCancel, submitting }: SectionFormProps<ContactLinkValues> & { clients: Client[]; vendors: Vendor[] }) {
  const [kind, setKind] = useState<ContactLinkKind | ''>(contactLinkKind(initial) ?? '');
  const [linkId, setLinkId] = useState(initial.clientId ?? initial.vendorId ?? '');
  const [role, setRole] = useState<string>(initial.role ?? '');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit(contactLink(kind && linkId ? kind : null, linkId || null, (role || null) as Contact['role']));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <LinkFields
        kind={kind}
        setKind={setKind}
        linkId={linkId}
        setLinkId={setLinkId}
        role={role}
        setRole={setRole}
        clients={clients}
        vendors={vendors}
      />
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}

export interface ContactDetailsValues {
  name: string;
  email: string;
  phone: string;
  address: Address;
}

// Details section: name, email, phone and address
export function ContactDetailsForm({ initial, onSubmit, onCancel, submitting }: SectionFormProps<ContactDetailsValues>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (!values.name.trim()) found.name = 'Enter a name';
    if (values.email.trim() && !isValidEmail(values.email.trim())) found.email = 'Enter a valid email address';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    await onSubmit({ ...values, name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim() });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <Field label="Name" required error={errors.name}>
        <Input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={Boolean(errors.name)} />
      </Field>
      <FieldRow>
        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field label="Phone">
          <Input type="tel" value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} />
        </Field>
      </FieldRow>
      <AddressFields value={values.address} onChange={(address) => setValues({ ...values, address })} />
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
