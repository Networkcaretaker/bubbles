import { ClipboardList, Hourglass, Info, Package, Ruler } from 'lucide-react';
import { WaitingBadge } from './WaitingBadge';
import type { Batch } from '../../types/batch_interface';
import type { ClientJob } from '../../types/client_job_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { plural } from '../../functions/shared_functions';
import { BATCH_STATUS_TONES, batchColourLabel, batchLabel, batchStatusLabel, formatBatchSize, formatBags, itemCount } from '../../functions/batch_functions';
import { JobIcon } from '../client-jobs/Card';

interface CardProps {
  batch: Batch;
  name: string; // The Client Job's name (or the walk-in's)
  orderLabel?: string; // "WO-0007"
  bagsCount?: number | null;
  clientJob?: ClientJob;
  waiting?: string; // "Waiting for B1.1 Stain treatment (2 items)", when its items are away
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ batch, name, orderLabel, bagsCount, clientJob, waiting, expanded, onToggle }: CardProps) {
  const size = formatBatchSize(batch);
  return (
    <BaseCard
      title={batchLabel(batch)}
      subtitle={`${name}${orderLabel ? ` · ${orderLabel}` : ''}`}
      avatar={<JobIcon job={{ jobType: clientJob?.jobType ?? 'residential' }} />}
      badge={
        <span className="flex flex-col items-end gap-1">
          <Badge tone={BATCH_STATUS_TONES[batch.status]}>{batchStatusLabel(batch.status)}</Badge>
          <WaitingBadge text={waiting ?? ''} short />
        </span>
      }
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        {waiting && <DetailRow icon={Hourglass}>{waiting}</DetailRow>}
        <DetailRow icon={ClipboardList}>
          {name}
          {orderLabel ? ` · ${orderLabel}` : ''}
        </DetailRow>
        <DetailRow icon={Package}>
          {plural(itemCount(batch.itemLines ?? []), 'item')}
          {batch.bagNumbers?.length ? ` · bags ${formatBags(batch.bagNumbers, bagsCount)}` : ''}
        </DetailRow>
        {(size || batch.colour || batch.tag) && (
          <DetailRow icon={Ruler}>{[size, batch.colour ? batchColourLabel(batch.colour) : '', batch.tag ? `Tag ${batch.tag}` : ''].filter(Boolean).join(' · ')}</DetailRow>
        )}
      </CardSection>
      <CardActions>
        <CardAction icon={ClipboardList} label="Open the work order" to={`/work-orders/${batch.workOrderId}`} />
        <CardAction icon={Info} label={`Open ${batchLabel(batch)}`} primary to={`/batches/${batch.id}`} />
      </CardActions>
    </BaseCard>
  );
}
