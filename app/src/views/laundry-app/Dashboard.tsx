import { useParams } from 'react-router-dom';
import { Briefcase, Building2, ClipboardList, Gauge, LayoutDashboard, Layers, Package, PackageOpen, SearchCheck, Shirt, Truck } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { staffHooks } from '../../hooks/staffHooks';
import { formatDay, greeting } from '../../functions/shared_functions';
import { dayKey } from '../../functions/workday_functions';

// /laundry-app/{staffId} (Feature Phase 9): the staff member's dashboard. A welcome and the app's sections for now;
// features come later. For now (James, 2026-12-04) Booking In opens the admin Work Orders list filtered to
// Scheduled (new orders); Inspection, Ironing and Packing open the admin Batches list filtered to Sorting, Ironing
// and Packing; Machines asks washers or dryers, then opens the admin Machines list for that type; Clients, Client
// Jobs, Work Orders and Batches open the admin lists. Deliveries is a placeholder until James explains it. Batches will get more statuses (waiting for the next step) later.
export default function StaffDashboard() {
  const { staffId } = useParams<{ staffId: string }>();
  const { data: member, isLoading, error, refetch } = staffHooks.useOneNamed(staffId);
  const base = `/laundry-app/${staffId}`;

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
            <p className="mt-2 text-accent-100">Welcome to the laundry app.</p>
          </div>
          {/* The day's work, in the order it happens */}
          <TouchGrid>
            <TouchCard title="Deliveries" icon={Truck} soon />
            <TouchCard to={`${base}/work-orders?status=scheduled`} title="Booking In" subtitle="New work orders" icon={PackageOpen} />
            <TouchCard to={`${base}/batches?status=sorting`} title="Inspection" subtitle="Batches being sorted" icon={SearchCheck} />
            <TouchCard to={`${base}/machines`} title="Machines" subtitle="Washers and dryers" icon={Gauge} />
            <TouchCard to={`${base}/batches?status=ironing`} title="Ironing" subtitle="Batches being ironed" icon={Shirt} />
            <TouchCard to={`${base}/batches?status=packing`} title="Packing" subtitle="Batches being packed" icon={Package} />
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
