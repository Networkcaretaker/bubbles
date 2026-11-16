import { Building2, CalendarClock, Info, Package, Truck } from 'lucide-react';
import type { WorkOrder } from '../../types/work_order_interface';
import type { ClientJob } from '../../types/client_job_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatDate, plural } from '../../functions/shared_functions';
import {
  WORK_ORDER_STATUS_TONES,
  dueState,
  formatDueDate,
  logisticsLabel,
  workOrderName,
  workOrderNumber,
  workOrderStatusLabel,
} from '../../functions/work_order_functions';
import { JobIcon } from '../client-jobs/Card';
import { DueBadge } from './DueBadge';

interface CardProps {
  order: WorkOrder;
  clientName?: string;
  clientJob?: ClientJob;
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ order, clientName, clientJob, expanded, onToggle }: CardProps) {
  const counts = [
    order.bagsCount != null ? plural(order.bagsCount, 'bag') : null,
    order.itemsCount != null ? plural(order.itemsCount, 'item') : null,
  ].filter(Boolean);

  return (
    <BaseCard
      title={workOrderName(clientJob, clientName)}
      subtitle={`${workOrderNumber(order)} · ${clientName ?? 'Unknown client'}`}
      avatar={<JobIcon job={{ jobType: clientJob?.jobType ?? 'residential' }} />}
      badge={<Badge tone={WORK_ORDER_STATUS_TONES[order.status]}>{workOrderStatusLabel(order.status)}</Badge>}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        <DetailRow icon={Building2}>{clientName ?? 'Unknown client'}</DetailRow>
        <DetailRow icon={CalendarClock}>
          <span className="flex flex-wrap items-center gap-2">
            Due {formatDueDate(order.dueDate)} <DueBadge state={dueState(order)} />
          </span>
        </DetailRow>
        {order.dateReceived && <DetailRow icon={CalendarClock}>Received {formatDate(order.dateReceived)}</DetailRow>}
        {order.logistics !== 'none' && <DetailRow icon={Truck}>{logisticsLabel(order.logistics)}</DetailRow>}
        {counts.length > 0 && <DetailRow icon={Package}>{counts.join(' · ')}</DetailRow>}
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${workOrderNumber(order)}`} to={`/work-orders/${order.id}`} />
      </CardActions>
    </BaseCard>
  );
}
