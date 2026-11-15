import { collection, doc, getDocs, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, createCrudService, currentUserStamp, friendlyError } from './firebase/crud';
import type { NewRecord } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { Client } from '../types/client_interface';
import type { ClientJob } from '../types/client_job_interface';
import { NEW_CLIENT_DEFAULTS, NEW_CLIENT_JOB_DEFAULTS } from '../functions/client_functions';

const base = createCrudService<Client>('clients', { label: 'client', sort: [orderBy('name')] });

export const clientService = {
  ...base,

  // New clients pay on receipt and have no separate invoice email until set
  create: (data: NewRecord<Client>) => base.create({ ...NEW_CLIENT_DEFAULTS, ...data }),

  // Walk-in (e.g. a tourist): just a name and phone. Creates the client (type Individual, pays on receipt) and its
  // "General" Client Job together, so work orders can be booked straight away. Returns both.
  async quickAddWalkIn({ name, phone }: { name: string; phone: string }): Promise<{ client: Client; job: ClientJob }> {
    if (!name.trim()) throw new AppError('Enter a name', 'invalid');
    try {
      const now = new Date().toISOString();
      const createdBy = await currentUserStamp();
      const timestamp = { createdAt: now, updatedAt: now };
      const clientRef = doc(collection(db, 'clients'));
      const jobRef = doc(collection(db, 'client-jobs'));
      const client: Client = {
        ...NEW_CLIENT_DEFAULTS,
        id: clientRef.id,
        name: name.trim(),
        phone: phone.trim(),
        email: '',
        address: {},
        clientType: 'individual',
        status: 'active',
        timestamp,
        createdBy,
      };
      const job: ClientJob = {
        ...NEW_CLIENT_JOB_DEFAULTS,
        id: jobRef.id,
        name: 'General',
        jobType: 'general',
        status: 'active',
        clientId: clientRef.id,
        address: {},
        washProgramIds: [],
        notes: [],
        timestamp,
        createdBy,
      };
      const batch = writeBatch(db);
      batch.set(clientRef, client);
      batch.set(jobRef, job);
      await batch.commit();
      return { client, job };
    } catch (error) {
      throw friendlyError('add the walk-in client', error);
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
      contacts.docs.forEach((contact) => batch.update(contact.ref, { clientId: null, role: null }));
      clientJobs.docs.forEach((job) => batch.delete(job.ref));
      batch.delete(doc(db, 'clients', id));
      await batch.commit();
    } catch (error) {
      throw friendlyError('delete client', error);
    }
  },
};
