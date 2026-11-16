import { AlertTriangle, Clock } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import type { DueState } from '../../functions/work_order_functions';

// How close an active order is to its due day: icon + word, never colour alone. Nothing for 'later' or none.
export function DueBadge({ state }: { state: DueState | null }) {
  if (state === 'overdue') {
    return (
      <Badge tone="danger">
        <span className="flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Overdue
        </span>
      </Badge>
    );
  }
  if (state === 'today') {
    return (
      <Badge tone="warning">
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" /> Due today
        </span>
      </Badge>
    );
  }
  if (state === 'tomorrow') return <Badge tone="muted">Due tomorrow</Badge>;
  return null;
}
