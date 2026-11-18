import { Badge } from '../../components/ui/Badge';
import type { MachineStatus } from '../../functions/process_step_functions';

// Free / Running / Overrunning / Out of service, as a badge (word, not just colour)
export function MachineBadge({ status }: { status: MachineStatus }) {
  if (status.state === 'out-of-service') return <Badge tone="muted">Out of service</Badge>;
  if (status.state === 'free') return <Badge tone="success">Free</Badge>;
  const overrunning = status.minutesLeft !== null && status.minutesLeft !== undefined && status.minutesLeft < 0;
  return <Badge tone={overrunning ? 'danger' : 'warning'}>{overrunning ? 'Overrunning' : 'Running'}</Badge>;
}
