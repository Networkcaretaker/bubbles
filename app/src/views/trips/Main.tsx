import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Route } from 'lucide-react';
import type { Trip } from '../../types/trip_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { TRIP_KIND_OPTIONS, tripDay } from '../../functions/trip_functions';
import { todayString } from '../../functions/quote_functions';
import { addDays, workOrderName } from '../../functions/work_order_functions';
import { tripHooks } from '../../hooks/deliveryHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { clientHooks, clientJobHooks } from '../../hooks/clientHooks';
import { packageHooks } from '../../hooks/packageHooks';
import { TripRow } from './TripRow';

// The collections and deliveries to do (Phase 9c): a day's trips, anything overdue, "when ready" deliveries that are
// ready, and trips not booked yet. Marking one done moves its work order on (Received / Delivered).
export default function Main() {
  const trips = tripHooks.useList();
  const { data: orders = [] } = workOrderHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const { data: packages = [] } = packageHooks.useList();
  const today = todayString();
  const [day, setDay] = useState(today);
  const [kind, setKind] = useState('');

  const orderById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const clientById = useMemo(() => new Map(clients.map((client) => [client.id, client])), [clients]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const packageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of packages) counts.set(line.workOrderId, (counts.get(line.workOrderId) ?? 0) + line.quantity);
    return counts;
  }, [packages]);

  const shown = (trips.data ?? []).filter((trip) => !kind || trip.kind === kind);
  const groups = tripDay(shown, orderById, day, today);
  const dayTitle = day === today ? 'Today' : day === addDays(today, 1) ? 'Tomorrow' : new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const row = (trip: Trip, showDay = false) => (
    <TripRow
      key={trip.id}
      trip={trip}
      order={orderById.get(trip.workOrderId)}
      client={clientById.get(trip.clientId)}
      name={workOrderName(jobById.get(trip.clientJobId), clientById.get(trip.clientId)?.name)}
      packages={packageCounts.get(trip.workOrderId) ?? null}
      showDay={showDay}
    />
  );

  const sections: { title: string; trips: Trip[]; showDay?: boolean; note?: string }[] = [
    { title: 'Overdue', trips: groups.overdue, showDay: true, note: 'Booked for an earlier day and not done' },
    { title: dayTitle, trips: groups.day },
    { title: 'Ready to deliver', trips: groups.readyToDeliver, note: '“When ready” deliveries whose work order is ready' },
    { title: 'Not booked yet', trips: groups.notBooked, showDay: true },
    { title: 'When ready: still in progress', trips: groups.waiting, note: 'They move up to Ready to deliver when the work order is ready' },
  ];

  return (
    <Page title="Logistics" icon={Route}>
      <Panel>
        <FieldRow>
          <Field label="Day">
            <div className="flex items-center gap-1">
              <IconButton icon={ChevronLeft} label="Day before" onClick={() => setDay(addDays(day, -1))} />
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value || today)} />
              <IconButton icon={ChevronRight} label="Day after" onClick={() => setDay(addDays(day, 1))} />
            </div>
          </Field>
          <Field label="Show">
            <Select placeholder="Collections and deliveries" options={TRIP_KIND_OPTIONS.map((option) => ({ ...option, label: `${option.label}s only` }))} value={kind} onChange={(e) => setKind(e.target.value)} />
          </Field>
        </FieldRow>
        {day !== today && (
          <button type="button" className="mt-2 text-xs font-medium text-accent-300 underline hover:text-white" onClick={() => setDay(today)}>
            Back to today
          </button>
        )}
      </Panel>

      {trips.isLoading && <LoadingState />}
      {trips.error && <ErrorState message={trips.error.message} onRetry={() => trips.refetch()} />}

      {!trips.isLoading &&
        !trips.error &&
        sections.map((section) =>
          section.trips.length === 0 && section.title !== dayTitle ? null : (
            <Section key={section.title} title={`${section.title} (${section.trips.length})`}>
              {section.note && <p className="text-xs text-muted-300">{section.note}</p>}
              {section.trips.length === 0 ? (
                <p className="text-muted-300">No collections or deliveries booked for this day.</p>
              ) : (
                section.trips.map((trip) => row(trip, section.showDay))
              )}
            </Section>
          ),
        )}
    </Page>
  );
}
