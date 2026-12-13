import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError, updatedFields } from './firebase/crud';
import type { NewRecord } from './firebase/crud';
import { logRecord } from './activity_service';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Client, ClientType, JobType } from '../types/client_interface';
import type { ClientJob } from '../types/client_job_interface';
import type { Contact } from '../types/contact_interface';
import { NEW_CLIENT_DEFAULTS, NEW_CLIENT_JOB_DEFAULTS } from '../functions/client_functions';

const base = createCrudService<Client>('clients', { label: 'client', sort: [orderBy('name')] });

// A client and its first Client Job, created together (one write), with the usual defaults.
// The client can also bring its other details (email, address, billing…), e.g. from the Add client wizard.
async function addClientWithJob(
  clientValues: Pick<Client, 'name' | 'phone' | 'clientType' | 'status'> & Partial<NewRecord<Client>>,
  jobValues: Pick<ClientJob, 'name' | 'jobType' | 'status'>,
  action: string,
): Promise<{ client: Client; job: ClientJob }> {
  if (!clientValues.name.trim()) throw new AppError('Enter a name', 'invalid');
  try {
    const now = new Date().toISOString();
    const createdBy = await currentUserStamp();
    const timestamp = { createdAt: now, updatedAt: now };
    const clientRef = doc(collection(db, 'clients'));
    const jobRef = doc(collection(db, 'client-jobs'));
    const client: Client = {
      ...NEW_CLIENT_DEFAULTS,
      ...clientValues,
      id: clientRef.id,
      name: clientValues.name.trim(),
      phone: (clientValues.phone ?? '').trim(),
      email: clientValues.email ?? '',
      address: clientValues.address ?? {},
      timestamp,
      createdBy,
      updatedBy: createdBy,
    };
    const job: ClientJob = {
      ...NEW_CLIENT_JOB_DEFAULTS,
      ...jobValues,
      id: jobRef.id,
      name: jobValues.name.trim(),
      clientId: clientRef.id,
      address: {},
      washProgramIds: [],
      notes: [],
      timestamp,
      createdBy,
      updatedBy: createdBy,
    };
    const batch = writeBatch(db);
    batch.set(clientRef, client);
    batch.set(jobRef, job);
    await batch.commit();
    logRecord('create', 'clients', 'client', client.id, client.name);
    logRecord('create', 'client-jobs', 'client job', job.id, `${job.name} (${client.name})`);
    return { client, job };
  } catch (error) {
    throw friendlyError(action, error);
  }
}

export const clientService = {
  ...base,

  // New clients pay on receipt and have no separate invoice email until set
  create: (data: NewRecord<Client>) => base.create({ ...NEW_CLIENT_DEFAULTS, ...data }),

  // Walk-in (e.g. a tourist): just a name and phone. Creates the client (type Individual, pays on receipt) and its
  // "General" Client Job together, so work orders can be booked straight away. Returns both.
  quickAddWalkIn({ name, phone }: { name: string; phone: string }): Promise<{ client: Client; job: ClientJob }> {
    return addClientWithJob(
      { name, phone, clientType: 'individual', status: 'active' },
      { name: 'General', jobType: 'general', status: 'active' },
      'add the walk-in client',
    );
  },

  // A new enquiry, e.g. a WhatsApp message asking for a quote (8h): name, type and phone, with its first Client Job
  // (name and type). The client starts as Prospect and the job as Pending, until its first work order makes them Active.
  quickAddProspect(values: { name: string; phone: string; clientType: ClientType; jobName: string; jobType: JobType }): Promise<{ client: Client; job: ClientJob }> {
    if (!values.jobName.trim()) return Promise.reject(new AppError('Enter a name for the Client Job', 'invalid'));
    return addClientWithJob(
      { name: values.name, phone: values.phone, clientType: values.clientType, status: 'prospect' },
      { name: values.jobName, jobType: values.jobType, status: 'pending' },
      'add the new client',
    );
  },

  // The Add client wizard: the client with everything entered, plus its first Client Job (Pending until its first
  // work order) and first contact when they were added, saved together in one write. Returns all three (null for a
  // part that wasn't added).
  async createFromWizard(
    clientValues: NewRecord<Client>,
    jobValues: Pick<ClientJob, 'name' | 'jobType'> | null,
    contactValues: Pick<Contact, 'name' | 'email' | 'phone' | 'role'> | null,
  ): Promise<{ client: Client; job: ClientJob | null; contact: Contact | null }> {
    if (!clientValues.name.trim()) throw new AppError('Enter a name', 'invalid');
    if (jobValues && !jobValues.name.trim()) throw new AppError('Enter a name for the Client Job', 'invalid');
    if (contactValues && !contactValues.name.trim()) throw new AppError('Enter the contact’s name', 'invalid');
    try {
      const now = new Date().toISOString();
      const createdBy = await currentUserStamp();
      const stamps = { timestamp: { createdAt: now, updatedAt: now }, createdBy, updatedBy: createdBy };
      const batch = writeBatch(db);

      const clientRef = doc(collection(db, 'clients'));
      const client: Client = { ...NEW_CLIENT_DEFAULTS, ...clientValues, id: clientRef.id, name: clientValues.name.trim(), ...stamps };
      batch.set(clientRef, client);

      let job: ClientJob | null = null;
      if (jobValues) {
        const jobRef = doc(collection(db, 'client-jobs'));
        job = {
          ...NEW_CLIENT_JOB_DEFAULTS,
          ...jobValues,
          status: 'pending',
          id: jobRef.id,
          name: jobValues.name.trim(),
          clientId: clientRef.id,
          address: {},
          washProgramIds: [],
          notes: [],
          ...stamps,
        };
        batch.set(jobRef, job);
      }

      let contact: Contact | null = null;
      if (contactValues) {
        const contactRef = doc(collection(db, 'contacts'));
        contact = {
          ...contactValues,
          id: contactRef.id,
          name: contactValues.name.trim(),
          email: contactValues.email.trim(),
          phone: contactValues.phone.trim(),
          clientId: clientRef.id,
          vendorId: null,
          supplierId: null,
          notes: [],
          ...stamps,
        };
        batch.set(contactRef, contact);
      }

      await batch.commit();
      logRecord('create', 'clients', 'client', client.id, client.name);
      if (job) logRecord('create', 'client-jobs', 'client job', job.id, `${job.name} (${client.name})`);
      if (contact) logRecord('create', 'contacts', 'contact', contact.id, `${contact.name} (${client.name})`);
      return { client, job, contact };
    } catch (error) {
      throw friendlyError('add the client', error);
    }
  },

  // Deletes the client and its Client Jobs, and unlinks its contacts (contacts are kept). All in one go.
  // Refused while work orders use the client.
  async remove(id: string): Promise<void> {
    const client = await base.getOne(id);
    await assertNotInUse(client.name, USED_BY.clients, id, 'Set it to Inactive instead.');
    try {
      const [contacts, clientJobs] = await Promise.all([
        getDocs(query(collection(db, 'contacts'), where('clientId', '==', id))),
        getDocs(query(collection(db, 'client-jobs'), where('clientId', '==', id))),
      ]);
      const batch = writeBatch(db);
      contacts.docs.forEach((contact) => batch.update(contact.ref, { clientId: null, role: null, ...updatedFields() }));
      clientJobs.docs.forEach((job) => batch.delete(job.ref));
      batch.delete(doc(db, 'clients', id));
      await batch.commit();
      logRecord('delete', 'clients', 'client', id, client.name);
      clientJobs.docs.forEach((job) => logRecord('delete', 'client-jobs', 'client job', job.id, `${job.data().name ?? ''} (${client.name})`));
    } catch (error) {
      throw friendlyError('delete client', error);
    }
  },
};
