import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { ClientJob } from '../../types/client_job_interface';
import type { WorkOrder } from '../../types/work_order_interface';
import { Section } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { LabelCards } from '../../components/labels/LabelCards';
import { plural } from '../../functions/shared_functions';
import { batchLabel } from '../../functions/batch_functions';
import { intakeBagLabels, labelNames, packageCount, packageLabels } from '../../functions/package_functions';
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
// number of packages to hand over. Printing comes later (from here and from each batch).
export default function LabelsSection({ order, batches, clientJob, clientName, name }: LabelsSectionProps) {
  const { data: lines = [] } = packageHooks.useForWorkOrder(order.id);
  const { data: designs = [] } = labelHooks.useList();
  const [show, setShow] = useState<'bags' | 'packages' | null>(null);

  const names = useMemo(() => labelNames(clientName, clientJob), [clientName, clientJob]);
  const bagLabels = useMemo(() => intakeBagLabels(order, name, names, designs), [order, name, names, designs]);
  const batchById = useMemo(() => new Map(batches.map((batch) => [batch.id, batch])), [batches]);
  const total = packageCount(lines);
  const packedBatches = batches.filter((batch) => lines.some((line) => line.batchId === batch.id));

  return (
    <Section title={`Labels${bagLabels.length + total ? ` (${bagLabels.length + total})` : ''}`}>
      {/* Intake bags */}
      <div className="space-y-1">
        <p className="flex items-center justify-between gap-2">
          <span>
            <span className="font-bold">Intake bags:</span> {bagLabels.length ? plural(bagLabels.length, 'label') : <span className="text-muted-300">no bags counted</span>}
          </span>
          {bagLabels.length > 0 && (
            <Button variant="secondary" icon={show === 'bags' ? EyeOff : Eye} onClick={() => setShow(show === 'bags' ? null : 'bags')}>
              {show === 'bags' ? 'Hide' : 'Show'}
            </Button>
          )}
        </p>
        {show === 'bags' && (
          <div className="overflow-x-auto">
            <LabelCards labels={bagLabels} />
          </div>
        )}
      </div>

      {/* Packages, batch by batch */}
      <div className="space-y-1 border-t border-accent-500/20 pt-2">
        <p className="flex items-center justify-between gap-2">
          <span>
            <span className="font-bold">Packages:</span> {total ? `${plural(total, 'label')} to hand over` : <span className="text-muted-300">nothing packed yet</span>}
          </span>
          {total > 0 && (
            <Button variant="secondary" icon={show === 'packages' ? EyeOff : Eye} onClick={() => setShow(show === 'packages' ? null : 'packages')}>
              {show === 'packages' ? 'Hide' : 'Show'}
            </Button>
          )}
        </p>
        {packedBatches.map((batch) => {
          const ofBatch = lines.filter((line) => line.batchId === batch.id);
          return (
            <div key={batch.id} className="space-y-1">
              <p className="text-xs">
                <Link to={`/batches/${batch.id}`} className="font-bold text-accent-300 hover:text-white">
                  {batchLabel(batch)}
                </Link>
                <span className="text-muted-300"> · {plural(packageCount(ofBatch), 'package')}: {ofBatch.map((line) => `${line.description} × ${line.quantity}`).join(', ')}</span>
              </p>
              {show === 'packages' && (
                <div className="overflow-x-auto pb-1">
                  <LabelCards labels={packageLabels(ofBatch, batchById, order, names, designs)} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
