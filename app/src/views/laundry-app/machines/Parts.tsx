import { Badge } from '../../../components/ui/Badge';

// Free / Running / Out of service, the same on the Machines list, a machine's page and the Washing, Drying and Ironing
// machines
export function MachineStateBadge({ outOfService, running }: { outOfService: boolean; running: boolean }) {
  return <Badge tone={outOfService ? 'danger' : running ? 'purple' : 'success'}>{outOfService ? 'Out of service' : running ? 'Running' : 'Free'}</Badge>;
}
