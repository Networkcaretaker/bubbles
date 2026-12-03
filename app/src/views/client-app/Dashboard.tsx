import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Briefcase,
  CalendarClock,
  CalendarPlus,
  FileText,
  LayoutDashboard,
  MapPin,
  MessagesSquare,
  Receipt,
  Repeat,
  Tag,
  Users,
} from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { clientHooks } from '../../hooks/clientHooks';
import { greeting } from '../../functions/shared_functions';

// /client-app/{clientId} (Feature Phase 9): the client's dashboard. A welcome, then Claude's ideas for the client app
// as placeholders (2026-12-04), to go through with James: what a client would want to see and do. None are built.
export default function ClientDashboard() {
  const { clientId } = useParams<{ clientId: string }>();
  const { data: client, isLoading, error, refetch } = clientHooks.useOne(clientId);

  return (
    <AppPage title="Dashboard" icon={LayoutDashboard} subtitle={client && <p className="truncate text-xs font-medium text-accent-300">{client.name}</p>}>
      {isLoading ? (
        <LoadingState />
      ) : error || !client ? (
        <ErrorState message={error?.message ?? 'Client not found.'} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="rounded-2xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-6">
            <p className="text-sm font-medium text-accent-300">{greeting()}</p>
            <p className="text-3xl font-bold text-white">Welcome, {client.name}</p>
            <p className="mt-2 text-accent-100">This is your laundry app. Soon you’ll be able to follow your jobs and orders here.</p>
          </div>

          {/* My laundry: the everyday things */}
          <TouchGrid>
            <TouchCard title="Book a Pickup" subtitle="Ask us to collect laundry" icon={CalendarPlus} soon />
            <TouchCard title="Where’s My Laundry?" subtitle="Live status of each order" icon={MapPin} soon />
            <TouchCard title="Deliveries" subtitle="When it’s coming back" icon={CalendarClock} soon />
            <TouchCard title="Regular Collections" subtitle="Your weekly schedule" icon={Repeat} soon />
            <TouchCard title="Report a Problem" subtitle="Missing, damaged or stained" icon={AlertTriangle} soon />
          </TouchGrid>
          <hr className="border-accent-500/50" />

          {/* My business with us */}
          <TouchGrid>
            <TouchCard title="Client Jobs" subtitle="Your properties and their orders" icon={Briefcase} soon />
            <TouchCard title="Linen With Us" subtitle="What we’re holding for you" icon={Boxes} soon />
            <TouchCard title="Reports" subtitle="Kilos, items and spend by month" icon={BarChart3} soon />
            <TouchCard title="Prices" subtitle="Your services and prices" icon={Tag} soon />
          </TouchGrid>
          <hr className="border-accent-500/50" />

          {/* Money */}
          <TouchGrid>
            <TouchCard title="Invoices & Payments" subtitle="See, download and pay" icon={Receipt} soon />
            <TouchCard title="Quotes" subtitle="Review and accept quotes" icon={FileText} soon />
          </TouchGrid>
          <hr className="border-accent-500/50" />

          {/* Talk to us and settings */}
          <TouchGrid>
            <TouchCard title="Messages" subtitle="Talk to the laundry" icon={MessagesSquare} soon />
            <TouchCard title="Team" subtitle="Who can order and see invoices" icon={Users} soon />
            <TouchCard title="Notifications" subtitle="Choose what we tell you" icon={Bell} soon />
          </TouchGrid>
        </>
      )}
    </AppPage>
  );
}
