import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, Printer } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { Section } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { LabelPrintPicker } from '../../components/labels/LabelPrintPicker';
import { plural } from '../../functions/shared_functions';
import { batchLabel } from '../../functions/batch_functions';
import { intakeBagLabels, labelNames, packageCount, packageLabels, vendorLabels } from '../../functions/package_functions';
import { vendorLabelRecords } from '../../functions/outsourcing_functions';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { serviceHooks } from '../../hooks/catalogHooks';
import { vendorHooks } from '../../hooks/vendorHooks';
import { packageHooks } from '../../hooks/packageHooks';
import { labelHooks } from '../../hooks/labelHooks';

interface LabelsSectionProps {
  order: WorkOrder;
  batches: Batch[];
  clientJob?: ClientJob;
  clientName?: string;
  name: string; // What the order is called (bag labels): "Villa Sol", or the walk-in's name
}

// Every label for the work order in one place: the intake bag labels, then each batch's package labels, and the
// number of packages to hand over. Each group opens to print all its labels, or the ones selected.
// A Ready batch's package labels can't be printed here (James, 2026-12-02): they've most likely been printed already,
// and Print all would print them again. They're shown greyed, and reprints are done from the batch's Packing section.
// Open, the package labels show batch by batch under each batch's line.
export default function LabelsSection({ order, batches, clientJob, clientName, name }: LabelsSectionProps) {
  const { data: lines = [] } = packageHooks.useForWorkOrder(order.id);
  const { data: designs = [] } = labelHooks.useList();
  const { data: outsourcing = [] } = outsourcingHooks.useForWorkOrder(order.id);
  const { data: vendors = [] } = vendorHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const [show, setShow] = useState<'bags' | 'packages' | 'vendors' | null>(null);

  const names = useMemo(() => labelNames(clientName, clientJob), [clientName, clientJob]);
  const bagLabels = useMemo(() => intakeBagLabels(order, name, names, designs), [order, name, names, designs]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const total = packageCount(lines);
  const packedBatches = batches.filter((batch) => lines.some((line) => line.batchId === batch.id));
  // Batches going to (or at) a vendor: one vendor label each
  const toVendors = useMemo(
    () => vendorLabels(vendorLabelRecords(batches, outsourcing, new Map(services.map((service) => [service.id, service]))), batchById, new Map(vendors.map((vendor) => [vendor.id, vendor.name])), order, names, designs),
    [batches, outsourcing, services, batchById, vendors, order, names, designs],
  );
  const labelTotal = bagLabels.length + total + toVendors.length;
  // Every package label, batch by batch, each captioned with its batch
  const allPackageLabels = packedBatches.flatMap((batch) =>
    packageLabels(
      lines.filter((line) => line.batchId === batch.id),
      batchById,
      order,
      names,
      designs,
      clientJob?.jobType,
    ).map((label) => ({ ...label, group: batch.id, blocked: batch.status === 'ready' })),
  );

  return (
    <Section title={`Labels${labelTotal ? ` (${labelTotal})` : ''}`}>
      {/* Intake bags */}
      <div className="space-y-1">
        <p className="flex items-center justify-between gap-2">
          <span>
            <span className="font-bold">Intake bags:</span> {bagLabels.length ? plural(bagLabels.length, 'label') : <span className="text-muted-300">no bags counted</span>}
          </span>
          {bagLabels.length > 0 && (
            <Button variant="secondary" icon={show === 'bags' ? EyeOff : Printer} onClick={() => setShow(show === 'bags' ? null : 'bags')}>
              {show === 'bags' ? 'Hide' : 'Labels'}
            </Button>
          )}
        </p>
        {show === 'bags' && <LabelPrintPicker labels={bagLabels} />}
      </div>

      {/* To vendors: batches being sent out (or at the vendor) */}
      {toVendors.length > 0 && (
        <div className="space-y-1 border-t border-accent-500/20 pt-2">
          <p className="flex items-center justify-between gap-2">
            <span>
              <span className="font-bold">To vendors:</span> {plural(toVendors.length, 'label')} ({toVendors.map((label) => label.caption).join(', ')})
            </span>
            <Button variant="secondary" icon={show === 'vendors' ? EyeOff : Printer} onClick={() => setShow(show === 'vendors' ? null : 'vendors')}>
              {show === 'vendors' ? 'Hide' : 'Labels'}
            </Button>
          </p>
          {show === 'vendors' && <LabelPrintPicker labels={toVendors} />}
        </div>
      )}

      {/* Packages, batch by batch */}
      <div className="space-y-1 border-t border-accent-500/20 pt-2">
        <p className="flex items-center justify-between gap-2">
          <span>
            <span className="font-bold">Packages:</span> {total ? `${plural(total, 'label')} to hand over` : <span className="text-muted-300">nothing packed yet</span>}
          </span>
          {total > 0 && (
            <Button variant="secondary" icon={show === 'packages' ? EyeOff : Printer} onClick={() => setShow(show === 'packages' ? null : 'packages')}>
              {show === 'packages' ? 'Hide' : 'Labels'}
            </Button>
          )}
        </p>
        {show !== 'packages' && packedBatches.map((batch) => <div key={batch.id}>{batchHeading(batch)}</div>)}
        {show === 'packages' && (
          <LabelPrintPicker labels={allPackageLabels} groups={packedBatches.map((batch) => ({ key: batch.id, heading: batchHeading(batch) }))} />
        )}
      </div>
    </Section>
  );

  // A batch's line: name (to the batch), its packages, and the Ready warning
  function batchHeading(batch: Batch) {
    const ofBatch = lines.filter((line) => line.batchId === batch.id);
    return (
      <div className="space-y-1">
        <p className="text-xs">
          <Link to={`/batches/${batch.id}`} className="font-bold text-accent-300 hover:text-white">
            {batchLabel(batch)}
          </Link>
          <span className="text-muted-300"> · {plural(packageCount(ofBatch), 'package')}: {ofBatch.map((line) => `${line.description} × ${line.quantity}`).join(', ')}</span>
        </p>
        {batch.status === 'ready' && (
          <p className="text-xs font-bold text-danger-300">
            Ready: its labels have probably been printed. To print them again, open the batch.
          </p>
        )}
      </div>
    );
  }
}
