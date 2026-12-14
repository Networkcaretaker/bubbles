import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleAlert, Handshake, PackageCheck } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Badge } from '../../../components/ui/Badge';
import { Section } from '../../../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { outsourcingHooks } from '../../../hooks/outsourcingHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { BATCH_STATUS_TONES, batchLabel, batchStatusLabel, batchSummary, itemCount } from '../../../functions/batch_functions';
import { asNoteList, latestNoteText } from '../../../functions/note_functions';
import { isOverdueBack, isWithVendor, shortText } from '../../../functions/outsourcing_functions';
import { plural } from '../../../functions/shared_functions';
import { comingBackLabel } from '../../../functions/vendor_functions';
import { formatDueDate, workOrderNumber } from '../../../functions/work_order_functions';
import { toast } from '../../../stores/toastStore';
import type { CheckIn } from '../../../services/outsourcing_service';
import { JobHeader } from '../booking-in/Parts';
import { BatchCard } from '../inspection/Parts';
import { BatchItemList } from '../washing/BatchItemList';
import { IssueSteps } from '../washing/IssueSteps';
import { CheckInSteps } from './CheckInSteps';

// /laundry-app/{staffId}/outsourcing/{batchId} (James, 2026-12-14): a batch at a vendor. Who has it, since when, when
// it's due back and its items; then Back from vendor (CheckInSteps), as in the admin app, and Report an
// issue (IssueSteps, saved to the batch's notes, as on the Washing, Drying, Ironing and Packing pages).
export default function AppOutsourcingBatch() {
  const { staffId, batchId } = useParams<{ staffId: string; batchId: string }>();
  const navigate = useNavigate();
  const list = `/laundry-app/${staffId}/outsourcing`;
  const { data: batch, isLoading, error, refetch } = batchHooks.useOne(batchId);
  const records = outsourcingHooks.useForBatch(batchId);
  const { data: order } = workOrderHooks.useOne(batch?.workOrderId);
  const { data: job } = clientJobHooks.useOne(batch?.clientJobId);
  const { data: client } = clientHooks.useOne(batch?.clientId);
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const { data: member } = staffHooks.useOneNamed(staffId);
  const checkIn = outsourcingHooks.useCheckIn();
  const [step, setStep] = useState<'page' | 'check-in' | 'issue'>('page');

  const page = (children: ReactNode, label: string) => (
    <AppPage title="Outsourcing" icon={Handshake} back={list} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  if (isLoading || records.isLoading) return page(<LoadingState />, 'Loading');
  const loadError = error ?? records.error;
  if (loadError || !batch) return page(<ErrorState message={loadError?.message ?? 'Batch not found.'} onRetry={() => { refetch(); records.refetch(); }} />, 'Not found');

  const name = batchLabel(batch);
  const record = (records.data ?? []).find(isWithVendor);
  const lines = batch.itemLines ?? [];

  const save = async (values: Omit<CheckIn, 'returnedBy'>) => {
    if (!record) return;
    let result;
    try {
      result = await checkIn.mutateAsync({ id: record.id, values: { ...values, returnedBy: member ? { staffId: member.id, name: member.name } : null } });
    } catch {
      return; // The error message is shown automatically; stay on the last step
    }
    if (result === 'waiting') {
      toast.success(`${name}: saved what came back`);
      setStep('page');
      return;
    }
    toast.success(`${name} is back: ${values.ironing ? 'Ready to iron' : 'ready to pack'}`);
    navigate(list, { replace: true });
  };

  if (step === 'check-in' && record && batch.status === 'at-vendor') {
    return <CheckInSteps batch={batch} record={record} services={services} busy={checkIn.isPending} onSubmit={save} onCancel={() => setStep('page')} />;
  }
  if (step === 'issue') {
    return (
      <IssueSteps
        batch={batch}
        section="Outsourcing"
        reportedBy={member?.name ?? 'staff'}
        onDone={() => { setStep('page'); toast.success(`Issue noted on ${name}`); }}
        onCancel={() => setStep('page')}
      />
    );
  }

  const overdue = Boolean(record && isOverdueBack(record));
  // The newest note, whether it's on the batch (e.g. an issue reported here) or on the outsourcing record
  const note = latestNoteText([...asNoteList(batch.notes, batch), ...asNoteList(record?.notes)]);
  const rows: [string, ReactNode][] = record
    ? [
        ['Vendor', vendors.find((vendor) => vendor.id === record.vendorId)?.name ?? 'Deleted vendor'],
        ['Services', record.serviceIds.map((id) => services.find((service) => service.id === id)?.name ?? 'Deleted service').join(', ')],
        ['Sent', record.sentDate ? formatDueDate(record.sentDate) : ''],
        ['Expected back', record.expectedBackDate ? <span className={overdue ? 'text-danger-300' : ''}>{`${formatDueDate(record.expectedBackDate)}${overdue ? ' (overdue)' : ''}`}</span> : ''],
        ['Coming back', comingBackLabel(record.comingBack)],
        ['Their reference', record.vendorReference],
        ['Back so far', record.returnedCount !== null ? shortText(record) : ''],
        ['Latest note', note],
      ]
    : [];

  return page(
    <>
      {order && <JobHeader job={job} clientName={client?.name} extra={`${workOrderNumber(order)}${order.reference ? ` · ${order.reference}` : ''}`} compact />}
      <BatchCard
        label={name}
        detail={[batchSummary(batch, order?.bagsCount), plural(itemCount(lines), 'item')].filter(Boolean).join(' · ')}
        badge={<Badge tone={overdue ? 'danger' : BATCH_STATUS_TONES[batch.status]}>{overdue ? 'Overdue back' : batchStatusLabel(batch.status)}</Badge>}
      />
      {record && batch.status === 'at-vendor' ? (
        <>
          <Section title="With the vendor">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {rows
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-300">{label}</dt>
                    <dd className="min-w-0 break-words text-white">{value}</dd>
                  </div>
                ))}
            </dl>
          </Section>
          <BatchItemList lines={lines} />
          <TouchGrid>
            <TouchCard title="Back from vendor" subtitle="Count the items and check them in" icon={PackageCheck} onClick={() => setStep('check-in')} />
            <TouchCard title="Report an issue" subtitle="Stain, damage, wrong count…" icon={CircleAlert} onClick={() => setStep('issue')} />
          </TouchGrid>
        </>
      ) : (
        <EmptyState
          icon={Handshake}
          title={batch.status === 'at-vendor' ? `No record of ${name} being sent` : `${name} is at ${batchStatusLabel(batch.status)}`}
          message={batch.status === 'at-vendor' ? 'Change its status on the batch’s page in the admin app.' : 'It isn’t with a vendor now.'}
        />
      )}
    </>,
    name,
  );
}
