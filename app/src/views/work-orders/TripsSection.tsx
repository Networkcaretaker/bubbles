import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CheckCircle2, Map as MapIcon, MapPin, Pencil, StickyNote, Truck, X } from 'lucide-react';
import type { Trip, TripTiming } from '../../types/trip_interface';
import type { Logistics, WorkOrder } from '../../types/work_order_interface';
import type { DeliveryZone } from '../../types/delivery_zone_interface';
import { Section, DetailRow } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { Choice, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { AddressFields } from '../../components/forms/AddressFields';
import { formatAddress, formatDate, numberToText, toPositiveNumber } from '../../functions/shared_functions';
import { formatEuro } from '../../functions/catalog_functions';
import { formatZonePrice } from '../../functions/delivery_functions';
import { TRIP_TIMING_OPTIONS, formatTripPayment, formatTripWhen, tripCharges, tripKindLabel, tripKindsFor } from '../../functions/trip_functions';
import { LOGISTICS_OPTIONS, logisticsLabel } from '../../functions/work_order_functions';
import { deliveryZoneHooks, tripHooks } from '../../hooks/deliveryHooks';
import { workOrderHooks } from '../../hooks/workOrderHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { LogisticsForm } from './Form';

type Editing = 'logistics' | string | null; // 'logistics' or a trip's id

// Collection and delivery (Phase 9b): the logistics choice and its trips, each with its day or "when ready", address,
// zone and the charge it adds
export default function TripsSection({ order }: { order: WorkOrder }) {
  const { data: trips = [] } = tripHooks.useForWorkOrder(order.id);
  const { data: zones = [] } = deliveryZoneHooks.useList();
  const setLogistics = workOrderHooks.useSetLogistics();
  const updateTrip = tripHooks.useUpdate();
  const [editing, setEditing] = useState<Editing>(null);

  const zoneById = useMemo(() => new Map(zones.map((zone) => [zone.id, zone])), [zones]);
  const charges = useMemo(() => new Map(tripCharges(trips, zoneById).map((line) => [line.key.split('|')[1], line])), [trips, zoneById]);

  const saveLogistics = async (logistics: Logistics) => {
    const losing = trips.filter((trip) => !tripKindsFor(logistics).includes(trip.kind));
    if (losing.length) {
      const confirmed = await confirmDialog({
        title: `Remove the ${losing.map((trip) => tripKindLabel(trip.kind).toLowerCase()).join(' and ')}?`,
        message: 'Its day, address and zone are removed with it. Confirmed charges show the change until they are updated.',
        confirmLabel: 'Remove',
        danger: true,
      });
      if (!confirmed) return;
    }
    try {
      await setLogistics.mutateAsync({ id: order.id, logistics });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Collection and delivery saved');
    setEditing(null);
  };

  const saveTrip = async (trip: Trip, changes: TripValues) => {
    try {
      await updateTrip.mutateAsync({ id: trip.id, changes });
    } catch {
      return;
    }
    toast.success(`${tripKindLabel(trip.kind)} saved`);
    setEditing(null);
  };

  return (
    <Section
      title="Collection and delivery"
      actions={
        editing === 'logistics' ? (
          <IconButton icon={X} label="Cancel" active onClick={() => setEditing(null)} />
        ) : (
          <IconButton icon={Pencil} label="Change collection and delivery" onClick={() => setEditing('logistics')} />
        )
      }
    >
      {editing === 'logistics' ? (
        <LogisticsForm initial={order.logistics} onSubmit={saveLogistics} onCancel={() => setEditing(null)} submitting={setLogistics.isPending} />
      ) : (
        <DetailRow icon={Truck}>
          <span className="font-bold">{logisticsLabel(order.logistics)}</span>
          <span className="block text-muted-300">{LOGISTICS_OPTIONS.find((option) => option.value === order.logistics)?.description}</span>
        </DetailRow>
      )}

      {trips.map((trip) => {
        const zone = trip.zoneId ? zoneById.get(trip.zoneId) : undefined;
        const charge = charges.get(trip.id);
        return (
          <div key={trip.id} className="space-y-1 rounded-lg border border-accent-500/50 p-2">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-bold text-white">{tripKindLabel(trip.kind)}</p>
              {trip.status === 'done' && (
                <Badge tone="success">
                  <CheckCircle2 className="mr-1 inline h-3 w-3" />
                  Done
                </Badge>
              )}
              {editing === trip.id ? (
                <IconButton icon={X} label="Cancel" active onClick={() => setEditing(null)} />
              ) : (
                <IconButton icon={Pencil} label={`Edit ${tripKindLabel(trip.kind).toLowerCase()}`} onClick={() => setEditing(trip.id)} />
              )}
            </div>
            {editing === trip.id ? (
              <TripForm trip={trip} zones={zones} onSubmit={(changes) => saveTrip(trip, changes)} onCancel={() => setEditing(null)} submitting={updateTrip.isPending} />
            ) : (
              <>
                <DetailRow icon={CalendarClock}>{formatTripWhen(trip)}</DetailRow>
                <DetailRow icon={MapPin}>{formatAddress(trip.address)}</DetailRow>
                {trip.instructions && <DetailRow icon={StickyNote}>{trip.instructions}</DetailRow>}
                {trip.status === 'done' && (
                  <DetailRow icon={CheckCircle2}>
                    Done{trip.doneBy ? ` by ${trip.doneBy.name}` : ''}
                    {trip.doneAt ? `, ${formatDate(trip.doneAt)}` : ''}
                    {trip.payment && <span className="text-accent-200"> · {formatTripPayment(trip.payment)}</span>}
                  </DetailRow>
                )}
                <DetailRow icon={MapIcon}>
                  {zone ? (
                    <Link to={`/delivery-zones/${zone.id}`} className="hover:text-accent-300">
                      {zone.name} <span className="text-muted-300">· {formatZonePrice(zone)}</span>
                    </Link>
                  ) : (
                    <span className="text-warning-300">No delivery zone chosen</span>
                  )}
                  {zone?.pricing === 'per-km' && <span className="text-muted-300"> · {trip.km ? `${trip.km} km` : 'km not entered'}</span>}
                </DetailRow>
                {charge && (
                  <p className={`flex items-center gap-1 text-xs ${charge.issue ? 'text-warning-300' : 'text-accent-300'}`}>
                    {charge.issue ? (
                      <>
                        <AlertTriangle className="h-3 w-3 shrink-0" /> Charge: {charge.issue}
                      </>
                    ) : (
                      <>Charge: {charge.unitPrice === 0 ? 'free' : formatEuro((charge.quantity ?? 0) * (charge.unitPrice ?? 0))}</>
                    )}
                  </p>
                )}
              </>
            )}
          </div>
        );
      })}
      {order.logistics !== 'none' && trips.length === 0 && (
        <p className="text-xs text-muted-300">No trips yet. Work orders made before trips existed get theirs when you change the choice and save it.</p>
      )}
    </Section>
  );
}

// ---------- One trip ----------

type TripValues = Pick<Trip, 'timing' | 'date' | 'timeFrom' | 'timeTo' | 'address' | 'instructions' | 'zoneId' | 'km'>;

interface TripFormProps {
  trip: Trip;
  zones: DeliveryZone[];
  onSubmit: (values: TripValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

function TripForm({ trip, zones, onSubmit, onCancel, submitting }: TripFormProps) {
  const [timing, setTiming] = useState<TripTiming>(trip.timing);
  const [date, setDate] = useState(trip.date ?? '');
  const [timeFrom, setTimeFrom] = useState(trip.timeFrom ?? '');
  const [timeTo, setTimeTo] = useState(trip.timeTo ?? '');
  const [address, setAddress] = useState(trip.address);
  const [instructions, setInstructions] = useState(trip.instructions);
  const [zoneId, setZoneId] = useState(trip.zoneId ?? '');
  const [km, setKm] = useState(numberToText(trip.km));
  const [error, setError] = useState<string>();

  const zone = zones.find((entry) => entry.id === zoneId);
  const options = zones
    .filter((entry) => entry.status === 'active' || entry.id === trip.zoneId)
    .map((entry) => ({ value: entry.id, label: `${entry.name} · ${formatZonePrice(entry)}` }));
  const slot = timing === 'slot';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const kmValue = km.trim() ? toPositiveNumber(km) : null;
    if (km.trim() && kmValue === null) return setError('Enter the km as a number, e.g. 35');
    if (slot && timeFrom && timeTo && timeFrom >= timeTo) return setError('The window must end after it starts');
    if (slot && !date && (timeFrom || timeTo)) return setError('Choose the day for the time window');
    setError(undefined);
    await onSubmit({
      timing,
      date: slot ? date || null : null,
      timeFrom: slot ? timeFrom || null : null,
      timeTo: slot ? timeTo || null : null,
      address,
      instructions: instructions.trim(),
      zoneId: zoneId || null,
      km: zone?.pricing === 'per-km' ? kmValue : trip.km,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {trip.kind === 'delivery' && (
        <Choice label="When" options={TRIP_TIMING_OPTIONS} value={timing} onChange={setTiming} hint={TRIP_TIMING_OPTIONS.find((option) => option.value === timing)?.description} />
      )}
      {slot && (
        <>
          <Field label="Day" hint={trip.kind === 'delivery' ? 'The agreed day: it also becomes the work order’s due date' : 'Leave empty if not booked yet'}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <FieldRow>
            <Field label="From" hint="Optional">
              <Input type="time" value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)} />
            </Field>
            <Field label="To" hint="Optional">
              <Input type="time" value={timeTo} onChange={(e) => setTimeTo(e.target.value)} />
            </Field>
          </FieldRow>
        </>
      )}
      <AddressFields value={address} onChange={setAddress} />
      <Field label="For the driver" hint="e.g. Berth 14, ask for the captain">
        <Input value={instructions} onChange={(e) => setInstructions(e.target.value)} />
      </Field>
      <FieldRow>
        <Field label="Delivery zone" hint="Its price is this trip's charge">
          <Select placeholder="Not set" options={options} value={zoneId} onChange={(e) => setZoneId(e.target.value)} />
        </Field>
        {zone?.pricing === 'per-km' && (
          <Field label="Km" hint={`At ${formatZonePrice(zone)}`}>
            <Input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} />
          </Field>
        )}
      </FieldRow>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} />
    </form>
  );
}
