import { useLocation, useParams } from 'react-router-dom';

// Laundry app records (James, 2026-12-06): Clients → a client's Client Jobs → a job's Work Orders → an order's
// Batches, each a list in the app's style. The address follows the way taken, so Back goes one step up:
//   clients / clients/{client} / clients/{client}/jobs/{job} / clients/{client}/jobs/{job}/orders/{order}
//   client-jobs (all active) / client-jobs/{job} / client-jobs/{job}/orders/{order}
//   work-orders (all active) / work-orders/{order}
//   batches (all active; ?status= for Treatment, Ironing…)
// Batches have no links yet: later each opens in its section by status (Sorting → Inspection), and a Scheduled work
// order in Booking In.

// Where this page is inside the app, and where Back goes: the list one step up, or the Dashboard from a top list
export function useRecordPath() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const here = useLocation().pathname.replace(/\/+$/, '');
  const steps = here.slice(base.length + 1).split('/').filter(Boolean);
  const back = steps.length <= 1 ? base : steps.length === 2 ? `${base}/${steps[0]}` : `${base}/${steps.slice(0, -2).join('/')}`;
  return { base, here, back };
}
