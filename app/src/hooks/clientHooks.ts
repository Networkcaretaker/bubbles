import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { clientService } from '../services/client_service';
import { contactService } from '../services/contact_service';
import { clientJobService } from '../services/client_job_service';
import type { NewRecord } from '../services/firebase/crud';
import type { Client } from '../types/client_interface';
import type { ClientJob } from '../types/client_job_interface';
import type { Contact } from '../types/contact_interface';

export const clientHooks = {
  ...createCrudHooks('clients', clientService),

  // Deleting a client also unlinks its contacts and deletes its Client Jobs, so refresh all three
  useRemove() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: clientService.remove,
      onSuccess: (_result, id) => {
        queryClient.removeQueries({ queryKey: ['clients', id] });
        queryClient.invalidateQueries({ queryKey: ['clients'] });
        queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
        return queryClient.invalidateQueries({ queryKey: ['contacts'] });
      },
    });
  },

  // A new enquiry: Prospect client + Pending Client Job (8h), so refresh both
  useQuickAddProspect() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: clientService.quickAddProspect,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
        return queryClient.invalidateQueries({ queryKey: ['clients'] });
      },
    });
  },

  // Walk-in quick add: creates a client and its "General" Client Job, so refresh both
  // The Add client wizard: the client and, when added, its first Client Job and contact, saved together
  useCreateFromWizard() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({
        client,
        job,
        contact,
      }: {
        client: NewRecord<Client>;
        job: Pick<ClientJob, 'name' | 'jobType'> | null;
        contact: Pick<Contact, 'name' | 'email' | 'phone' | 'role'> | null;
      }) => clientService.createFromWizard(client, job, contact),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
        queryClient.invalidateQueries({ queryKey: ['contacts'] });
        return queryClient.invalidateQueries({ queryKey: ['clients'] });
      },
    });
  },

  useQuickAddWalkIn() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: clientService.quickAddWalkIn,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
        return queryClient.invalidateQueries({ queryKey: ['clients'] });
      },
    });
  },
};

const clientJobCrud = createCrudHooks('client-jobs', clientJobService);

export const clientJobHooks = {
  ...clientJobCrud,

  // Adding a job can make its Prospect client Active, so the clients refresh too
  useCreate() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: clientJobService.create,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['clients'] });
        return queryClient.invalidateQueries({ queryKey: clientJobCrud.keys.all });
      },
    });
  },

  // Client Jobs linked to one client. Refreshes automatically after any Client Job change.
  useForClient(clientId: string | undefined) {
    return useQuery({
      queryKey: ['client-jobs', 'client', clientId ?? ''],
      queryFn: () => clientJobService.getForClient(clientId as string),
      enabled: Boolean(clientId),
    });
  },
};

export const contactHooks = {
  ...createCrudHooks('contacts', contactService),

  // Contacts linked to one client. Refreshes automatically after any contact change.
  useForClient(clientId: string | undefined) {
    return useQuery({
      queryKey: ['contacts', 'client', clientId ?? ''],
      queryFn: () => contactService.getForClient(clientId as string),
      enabled: Boolean(clientId),
    });
  },

  // Contacts linked to one vendor. Refreshes automatically after any contact change.
  useForVendor(vendorId: string | undefined) {
    return useQuery({
      queryKey: ['contacts', 'vendor', vendorId ?? ''],
      queryFn: () => contactService.getForVendor(vendorId as string),
      enabled: Boolean(vendorId),
    });
  },

  // Contacts linked to one supplier. Refreshes automatically after any contact change.
  useForSupplier(supplierId: string | undefined) {
    return useQuery({
      queryKey: ['contacts', 'supplier', supplierId ?? ''],
      queryFn: () => contactService.getForSupplier(supplierId as string),
      enabled: Boolean(supplierId),
    });
  },
};
