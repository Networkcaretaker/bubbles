import { useParams } from 'react-router-dom';
import { Briefcase, Building2, ClipboardList, Clock, Droplets, MessagesSquare, Gauge, Handshake, LayoutDashboard, Layers, Package, PackageOpen, Receipt, SearchCheck, Shirt, Tag, Truck, Warehouse, WashingMachine, Wind } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { Badge } from '../../components/ui/Badge';
import { staffHooks } from '../../hooks/staffHooks';
import { workdayHooks } from '../../hooks/workdayHooks';
import { appMessageHooks } from '../../hooks/appMessageHooks';
import { useNow } from '../../hooks/useNow';
import { formatDay, greeting } from '../../functions/shared_functions';
import { CLOCK_STATUS, clockDetail, clockStatus, dayKey } from '../../functions/workday_functions';
import type { ClockStatus, Workday } from '../../types/workday_interface';
import { WelcomeLine } from './WelcomeLine';

// /laundry-app/{staffId} (Feature Phase 9): the staff member's dashboard. A welcome and the app's sections for now;
// features come later. Booking In and Inspection are the app's own flows (booking-in/, inspection/, James
// 2026-12-04). Treatment opens the app's Batches list filtered to Treatment; Outsourcing is
// outsourcing/ and Labels labels/ (2026-12-14); Machines lists every machine (machines/, 2026-12-14);
// Clients, Client Jobs, Work Orders and Batches open the app's own lists (records/, 2026-12-06). Logistics (collections and deliveries; was
// Deliveries, James 2026-12-04) is a placeholder until James explains it. Batches will get more statuses (waiting for the next step).
export default function StaffDashboard() {
  const { staffId } = useParams<{ staffId: string }>();
  const { data: member, isLoading, error, refetch } = staffHooks.useOneNamed(staffId);
  const clock = workdayHooks.useStaffDay(staffId);
  const { workday, status } = clock;
  const unread = appMessageHooks.useUnreadCount(staffId);
  const base = `/laundry-app/${staffId}`;
  // The Work buttons open only while you're working (James, 2026-12-06): not before Start, on a break or after Stop.
  // The Admin buttons always open.
  const locked = clock.isLoading || status !== 'working';

  return (
    <AppPage title="Dashboard" icon={LayoutDashboard} subtitle={member && <p className="truncate text-xs font-medium text-accent-300">{member.name}</p>}>
      {isLoading ? (
        <LoadingState />
      ) : error || !member ? (
        <ErrorState message={error?.message ?? 'Staff member not found.'} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-6">
            <p className="text-sm font-medium text-accent-300">{formatDay(dayKey())}</p>
            <p className="text-3xl font-bold text-white">
              {greeting()}, {member.name.split(' ')[0]}
            </p>
            <WelcomeLine status={status} workday={workday} loading={clock.isLoading} unread={unread} base={base} />
          </div>
          {/* Your day: clock in and out, your hours and your messages */}
          <TouchGrid>
            <TimeclockCard workday={workday} loading={clock.isLoading} to={`${base}/timeclock`} />
            <TouchCard
              to={`${base}/messages`}
              title="Messages"
              subtitle={unread ? `New messages in ${unread} conversation${unread === 1 ? '' : 's'}` : 'No new messages'}
              icon={MessagesSquare}
              badge={unread > 0 && <Badge tone="warning">{unread}</Badge>}
            />
          </TouchGrid>
          <hr className="border-accent-500/50" />
          {/* The day's work, in the order it happens */}
          {!clock.isLoading && locked && <p className="text-center text-sm font-medium text-accent-300">{LOCKED_HINT[status]}</p>}
          <TouchGrid>
            <TouchCard to={`${base}/booking-in`} title="Booking In" subtitle="New work orders" icon={PackageOpen} disabled={locked} />
            <TouchCard to={`${base}/inspection`} title="Inspection" subtitle="Sort orders into batches" icon={SearchCheck} disabled={locked} />
            {/* Washing and Drying (James, 2026-12-07 / 08): the app's own flows (washing/, drying/) */}
            <TouchCard to={`${base}/washing`} title="Washing" subtitle="Counted batches and wash queues" icon={WashingMachine} disabled={locked} />
            <TouchCard to={`${base}/drying`} title="Drying" subtitle="Washed batches, dryers and hang drying" icon={Wind} disabled={locked} />
            <TouchCard to={`${base}/ironing`} title="Ironing" subtitle="Dried batches and iron queues" icon={Shirt} disabled={locked} />
            <TouchCard to={`${base}/packing`} title="Packing" subtitle="Batches to pack, packages and labels" icon={Package} disabled={locked} />
          </TouchGrid>
          <hr className="border-accent-500/50" />
          {/* Other work (James, 2026-12-09): Billing comes later */}
          <TouchGrid>
            <TouchCard to={`${base}/batches?status=treatment`} title="Treatment" subtitle="Batches in stain treatment" icon={Droplets} disabled={locked} />
            <TouchCard to={`${base}/machines`} title="Machines" subtitle="Status, queues, servicing and problems" icon={Gauge} disabled={locked} />
            <TouchCard title="Logistics" subtitle="Collections and deliveries" icon={Truck} soon />
            <TouchCard to={`${base}/outsourcing`} title="Outsourcing" subtitle="Send to vendors and check back in" icon={Handshake} disabled={locked} />
            <TouchCard to={`${base}/inventory`} title="Inventory" subtitle="Stock, shopping list and deliveries" icon={Warehouse} disabled={locked} />
            <TouchCard to={`${base}/labels`} title="Labels" subtitle="Print a work order’s labels again" icon={Tag} disabled={locked} />
            <TouchCard title="Billing" subtitle="Charges and invoices" icon={Receipt} soon />
          </TouchGrid>
          <hr className="border-accent-500/50" />
          {/* Records */}
          <TouchGrid>
            <TouchCard to={`${base}/clients`} title="Clients" subtitle="Our clients" icon={Building2} />
            <TouchCard to={`${base}/client-jobs`} title="Client Jobs" subtitle="Our clients’ jobs" icon={Briefcase} />
            <TouchCard to={`${base}/work-orders`} title="Work Orders" subtitle="Orders in the laundry" icon={ClipboardList} />
            <TouchCard to={`${base}/batches`} title="Batches" subtitle="Batches being washed, dried and packed" icon={Layers} />
          </TouchGrid>
        </>
      )}
    </AppPage>
  );
}

// Why the Work buttons are greyed out
const LOCKED_HINT: Record<ClockStatus, string> = {
  off: 'Tap Timeclock and Start your day to open the work buttons.',
  working: '',
  break: 'You’re on a break. Tap Timeclock and Back to work to open the work buttons.',
  finished: 'You’ve stopped work. Tap Timeclock and Start a new shift to open the work buttons.',
};

// The Timeclock button (James, 2026-12-06; was Hours): today's status and times, live, as on the Timeclock
function TimeclockCard({ workday, loading, to }: { workday: Workday | undefined; loading: boolean; to: string }) {
  const now = useNow(30_000);
  const status = CLOCK_STATUS[clockStatus(workday)];
  return (
    <TouchCard
      to={to}
      title="Timeclock"
      subtitle={loading ? 'Loading…' : clockDetail(workday, now)}
      icon={Clock}
      badge={!loading && <Badge tone={status.tone}>{status.label}</Badge>}
    />
  );
}
