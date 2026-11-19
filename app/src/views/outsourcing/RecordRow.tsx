import { Link } from 'react-router-dom';
import type { Outsourcing } from '../../types/outsourcing_interface';
import { Badge } from '../../components/ui/Badge';
import { plural } from '../../functions/shared_functions';
import { OUTSOURCING_STATUS_TONES, countMismatch, isOverdueBack, isUnpaid, outsourcingStatusLabel } from '../../functions/outsourcing_functions';
import { formatDueDate } from '../../functions/work_order_functions';

interface RecordRowProps {
  record: Outsourcing;
  title: string; // "B1.1 Suits · Wardrobe"
  subtitle: string; // "CleanCo · WO-0046"
}

// One outsourcing record in a list: links to its batch (where its steps are), with status and dates
export function RecordRow({ record, title, subtitle }: RecordRowProps) {
  const overdue = isOverdueBack(record);
  const dates = [
    plural(record.sentCount, 'item'),
    record.sentDate ? `sent ${formatDueDate(record.sentDate)}` : '',
    record.expectedBackDate && !record.returnedDate ? `back by ${formatDueDate(record.expectedBackDate)}` : '',
    record.returnedDate ? `back ${formatDueDate(record.returnedDate)}` : '',
    record.returnedCount !== null ? `${record.returnedCount} returned` : '',
  ].filter(Boolean);
  return (
    <Link
      to={`/batches/${record.batchId}`}
      className={`flex items-center justify-between gap-2 border-l-2 pl-3 hover:text-accent-300 ${overdue ? 'border-danger-400' : 'border-accent-400'} ${record.status === 'checked' ? 'opacity-70' : ''}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        <span className="block truncate text-xs text-accent-100">{subtitle}</span>
        <span className={`block truncate text-xs ${overdue ? 'text-danger-300' : 'text-muted-300'}`}>
          {dates.join(' · ')}
          {countMismatch(record) && ' · count differs'}
          {isUnpaid(record) && ' · invoice not paid'}
        </span>
      </span>
      <Badge tone={overdue ? 'danger' : OUTSOURCING_STATUS_TONES[record.status]}>{overdue ? 'Overdue back' : outsourcingStatusLabel(record.status)}</Badge>
    </Link>
  );
}
