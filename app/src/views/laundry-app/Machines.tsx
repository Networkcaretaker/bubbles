import { useParams } from 'react-router-dom';
import { Gauge, WashingMachine, Wind } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';

// /laundry-app/{staffId}/machines (Feature Phase 9): the Machines button's second step, washers or dryers.
// For now each opens the admin Machines list filtered to that type (James, 2026-12-04); the app gets its own later.
export default function MachineChoice() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const list = `${base}/machines/list`;

  return (
    <AppPage title="Machines" icon={Gauge} back={base} subtitle={<p className="truncate text-xs font-medium text-accent-300">Washers or dryers?</p>}>
      <TouchGrid>
        <TouchCard to={`${list}?type=washer`} title="Washers" icon={WashingMachine} />
        <TouchCard to={`${list}?type=dryer`} title="Dryers" icon={Wind} />
      </TouchGrid>
    </AppPage>
  );
}
