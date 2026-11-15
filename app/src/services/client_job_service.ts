import { orderBy } from 'firebase/firestore';
import { createCrudService, listWhere } from './firebase/crud';
import type { NewRecord, RecordChanges } from './firebase/crud';
import { assertNotInUse } from './firebase/usage';
import { USED_BY } from './relationships';
import type { ClientJob, WashProgramOverride } from '../types/client_job_interface';
import { NEW_CLIENT_JOB_DEFAULTS } from '../functions/client_functions';

const base = createCrudService<ClientJob>('client-jobs', { label: 'client job', sort: [orderBy('name')] });

// The wash programs a job overrides with (Firestore can search a plain list, not a list of objects)
const washProgramIdsOf = (overrides: WashProgramOverride[] = []) => [...new Set(overrides.map((entry) => entry.washProgramId))];

export const clientJobService = {
  ...base,

  // New jobs start with the usual standing instructions (Standard inspection, 4 days, bags not separate)
  create: (data: NewRecord<ClientJob>) => {
    const job = { ...NEW_CLIENT_JOB_DEFAULTS, ...data };
    return base.create({ ...job, washProgramIds: washProgramIdsOf(job.washProgramOverrides) });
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
