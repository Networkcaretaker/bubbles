import { doc, getDoc, orderBy, updateDoc } from 'firebase/firestore';
import { db } from './firebase/config';
import { createCrudService, listWhere, updatedFields } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { ClientJob, WashProgramOverride } from '../types/client_job_interface';
import type { Client } from '../types/client_interface';
import { NEW_CLIENT_JOB_DEFAULTS } from '../functions/client_functions';

const base = createCrudService<ClientJob>('client-jobs', { label: 'client job', sort: [orderBy('name')] });

// The wash programs a job overrides with (Firestore can search a plain list, not a list of objects)
const washProgramIdsOf = (overrides: WashProgramOverride[] = []) => [...new Set(overrides.map((entry) => entry.washProgramId))];

// Prospect → Active, once the client has a Client Job. The job is already saved, so a failure here is only logged:
// the status can still be changed by hand on the client's page.
async function activateProspect(clientId: string): Promise<void> {
  try {
    const ref = doc(db, 'clients', clientId);
    const snapshot = await getDoc(ref);
    if (snapshot.exists() && (snapshot.data() as Client).status === 'prospect') await updateDoc(ref, { status: 'active', ...updatedFields() });
  } catch (error) {
    console.warn('Could not set the client to Active', error);
  }
}

export const clientJobService = {
  ...base,

  // New jobs start with the usual standing instructions (Standard inspection, 4 days, bags not separate).
  // A Prospect client becomes Active once it has a Client Job (James, 2026-11-28).
  async create(data: NewRecord<ClientJob>): Promise<ClientJob> {
    const job = { ...NEW_CLIENT_JOB_DEFAULTS, ...data };
    const created = await base.create({ ...job, washProgramIds: washProgramIdsOf(job.washProgramOverrides) });
    if (created.clientId) await activateProspect(created.clientId);
    return created;
  },

  update: (id: string, changes: RecordChanges<ClientJob>) =>
    base.update(id, changes.washProgramOverrides ? { ...changes, washProgramIds: washProgramIdsOf(changes.washProgramOverrides) } : changes),

  // Client Jobs linked to one client, sorted by name
  getForClient: (clientId: string) => listWhere<ClientJob>('client-jobs', 'clientId', clientId, "load the client's jobs"),

  // Refused while work orders use the job
  async remove(id: string): Promise<void> {
    const job = await base.getOne(id);
    await assertNotInUse(job.name, USED_BY['client-jobs'], id, 'Set it to Inactive instead.');
    await base.remove(id);
  },
};
