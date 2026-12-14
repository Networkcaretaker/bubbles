import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Handshake, Package, Palette, ShoppingBag, Tag, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { LabelPrintPicker } from '../../../components/labels/LabelPrintPicker';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { batchHooks } from '../../../hooks/batchHooks';
import { serviceHooks } from '../../../hooks/catalogHooks';
import { clientHooks, clientJobHooks } from '../../../hooks/clientHooks';
import { labelHooks } from '../../../hooks/labelHooks';
import { outsourcingHooks } from '../../../hooks/outsourcingHooks';
import { packageHooks } from '../../../hooks/packageHooks';
import { vendorHooks } from '../../../hooks/vendorHooks';
import { workOrderHooks } from '../../../hooks/workOrderHooks';
import { batchLabel, batchStatusLabel } from '../../../functions/batch_functions';
import { defaultDesignFor } from '../../../functions/label_functions';
import { vendorLabelRecords } from '../../../functions/outsourcing_functions';
import { designsPrintingWith, intakeBagLabels, labelNames, packageLabels, vendorLabels } from '../../../functions/package_functions';
import type { LabelToPrint } from '../../../functions/package_functions';
import { plural } from '../../../functions/shared_functions';
import { workOrderName, workOrderNumber } from '../../../functions/work_order_functions';
import type { LabelKind } from '../../../types/label_interface';
import { JobHeader } from '../booking-in/Parts';

type Kind = Exclude<LabelKind, 'marketing'>;

const KINDS: { value: Kind; title: string; icon: LucideIcon; none: string }[] = [
  { value: 'intake-bag', title: 'Intake', icon: ShoppingBag, none: 'No bags counted' },
  { value: 'vendor', title: 'Vendor', icon: Handshake, none: 'Nothing going to a vendor' },
  { value: 'package', title: 'Package', icon: Package, none: 'Nothing packed yet' },
  { value: 'stain', title: 'Stained', icon: TriangleAlert, none: 'No stained packages' },
];

const countOf = (labels: LabelToPrint[]) => labels.reduce((total, label) => total + Math.max(1, label.copies), 0);

// /laundry-app/{staffId}/labels/{orderId} (James, 2026-12-14): a work order's labels, to print again. Choose which
// (Intake, Vendor, Package, Stained; greyed when it has none) → the labels, to print all or the ones tapped, and
// Change design. They start with the design they'd normally print with (the batch's, its job type's or the Default);
// another one picked here is only for this printing: nothing is saved. Ready batches' labels can be printed here,
// unlike on the admin work order: printing again is what this section is for.
export default function AppOrderLabels() {
  const { staffId, orderId } = useParams<{ staffId: string; orderId: string }>();
  const list = `/laundry-app/${staffId}/labels`;
  const orderQuery = workOrderHooks.useOne(orderId);
  const batchesQuery = batchHooks.useForWorkOrder(orderId);
  const linesQuery = packageHooks.useForWorkOrder(orderId);
  const recordsQuery = outsourcingHooks.useForWorkOrder(orderId);
  const designsQuery = labelHooks.useList();
  const order = orderQuery.data;
  const jobQuery = clientJobHooks.useOne(order?.clientJobId);
  const clientQuery = clientHooks.useOne(order?.clientId);
  const vendorsQuery = vendorHooks.useList();
  const servicesQuery = serviceHooks.useList();
  const [kind, setKind] = useState<Kind | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<Partial<Record<Kind, string>>>({}); // The design picked here, by kind
  const [vendorCount, setVendorCount] = useState(1); // Vendor labels for each batch: one per bag or package going out

  const job = jobQuery.data;
  const clientName = clientQuery.data?.name;
  const batches = useMemo(() => batchesQuery.data ?? [], [batchesQuery.data]);
  const designs = useMemo(() => designsQuery.data ?? [], [designsQuery.data]);

  const labelsByKind = useMemo<Record<Kind, LabelToPrint[]>>(() => {
    if (!order) return { 'intake-bag': [], vendor: [], package: [], stain: [] };
    const names = labelNames(clientName, job);
    const use = designsPrintingWith(Object.values(picked), designs);
    // A design picked here goes before the batch's own
    const batchById = new Map(
      batches.map((batch) => [batch.id, { ...batch, packageLabelId: picked.package ?? batch.packageLabelId, stainLabelId: picked.stain ?? batch.stainLabelId }]),
    );
    const vendorNames = new Map((vendorsQuery.data ?? []).map((vendor) => [vendor.id, vendor.name]));
    const serviceById = new Map((servicesQuery.data ?? []).map((service) => [service.id, service]));
    // Batch by batch, with every line (packages and stained), so numbered ones (3/7) keep their numbers
    const packed = batches.flatMap((batch) =>
      packageLabels((linesQuery.data ?? []).filter((line) => line.batchId === batch.id), batchById, order, names, use, job?.jobType).map((label) => ({ ...label, group: batch.id })),
    );
    return {
      'intake-bag': intakeBagLabels(order, workOrderName(job, clientName), names, use),
      vendor: vendorLabels(vendorLabelRecords(batches, recordsQuery.data ?? [], serviceById), batchById, vendorNames, order, names, use, vendorCount),
      package: packed.filter((label) => label.design.kind === 'package'),
      stain: packed.filter((label) => label.design.kind === 'stain'),
    };
  }, [order, job, clientName, batches, designs, picked, vendorCount, linesQuery.data, recordsQuery.data, vendorsQuery.data, servicesQuery.data]);

  const page = (children: ReactNode, label: string, back: string | (() => void) = list) => (
    <AppPage title="Labels" icon={Tag} back={back} subtitle={<p className="truncate text-xs font-medium text-accent-300">{label}</p>}>
      {children}
    </AppPage>
  );

  // All of them first: a label printed before its client or vendor has loaded would be missing the name
  const queries = [orderQuery, batchesQuery, linesQuery, recordsQuery, designsQuery, jobQuery, clientQuery, vendorsQuery, servicesQuery];
  const error = queries.find((query) => query.error)?.error;
  if (error) return page(<ErrorState message={error.message} onRetry={() => queries.filter((query) => query.error).forEach((query) => query.refetch())} />, 'Not loaded');
  if (queries.some((query) => query.isLoading)) return page(<LoadingState />, 'Loading');
  if (!order) return page(<ErrorState message="Work order not found." />, 'Not found');

  const number = workOrderNumber(order);
  const header = <JobHeader job={job} clientName={clientName} extra={`${number}${order.reference ? ` · ${order.reference}` : ''}`} compact />;

  // 1. Which label
  if (!kind) {
    return page(
      <>
        {header}
        <p className="text-2xl font-bold text-white">Which labels?</p>
        <TouchGrid>
          {KINDS.map((option) => {
            const count = countOf(labelsByKind[option.value]);
            return (
              <TouchCard
                key={option.value}
                title={option.title}
                subtitle={count ? plural(count, 'label') : option.none}
                icon={option.icon}
                disabled={!count}
                onClick={() => setKind(option.value)}
              />
            );
          })}
        </TouchGrid>
      </>,
      number,
    );
  }

  const { title } = KINDS.find((option) => option.value === kind)!;
  const labels = labelsByKind[kind];
  const inUse = [...new Map(labels.map((label) => [label.design.id, label.design])).values()]; // Batches can have different ones
  const choices = designs.filter((design) => design.kind === kind);

  // 3. Another design
  if (choosing) {
    const defaultId = defaultDesignFor(kind, designs)?.id;
    return page(
      <>
        <p className="text-2xl font-bold text-white">Which design?</p>
        <p className="text-sm text-accent-300">Only for printing here: it doesn’t change the design the order normally uses.</p>
        <TouchGrid>
          {choices.map((design) => (
            <TouchCard
              key={design.id}
              title={design.name}
              subtitle={[`${design.widthMm} × ${design.heightMm} mm`, design.id === defaultId && 'Default', design.description].filter(Boolean).join(' · ')}
              icon={Tag}
              badge={inUse.some((entry) => entry.id === design.id) ? <Check className="h-6 w-6 shrink-0 text-accent-300" /> : undefined}
              onClick={() => {
                setPicked({ ...picked, [kind]: design.id });
                setChoosing(false);
              }}
            />
          ))}
        </TouchGrid>
      </>,
      `${number} · ${title} · Design`,
      () => setChoosing(false),
    );
  }

  // 2. The labels, to print
  const groups = batches
    .filter((batch) => labels.some((label) => label.group === batch.id))
    .map((batch) => ({ key: batch.id, heading: <p className="pt-2 text-base font-medium text-white">{`${batchLabel(batch)} · ${batchStatusLabel(batch.status)}`}</p> }));
  return page(
    <>
      {header}
      {kind === 'vendor' && (
        <TouchCounter label="How many labels?" hint="For each batch: one for each bag or package going out" value={vendorCount} max={50} onChange={(value) => setVendorCount(Math.max(1, value))} />
      )}
      {choices.length > 1 && <TouchCard title="Change design" subtitle={`Now: ${inUse.map((design) => design.name).join(', ')}`} icon={Palette} onClick={() => setChoosing(true)} />}
      <div className="space-y-3 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        <p className="text-lg font-medium text-white">{`${title} labels · ${countOf(labels)}`}</p>
        <LabelPrintPicker key={kind} labels={labels} groups={kind === 'package' || kind === 'stain' ? groups : undefined} />
      </div>
    </>,
    `${number} · ${title}`,
    () => setKind(null),
  );
}
