import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Plus, Truck } from 'lucide-react';
import type { PaymentInput } from '../../services/payment_service';
import type { Trip } from '../../types/trip_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { Field, Select } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDate } from '../../functions/shared_functions';
import { invoiceCredit, invoiceDue, paymentMethodLabel, sumAmounts } from '../../functions/payment_functions';
import { tripKindLabel } from '../../functions/trip_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { clientHooks } from '../../hooks/clientHooks';
import { tripHooks } from '../../hooks/deliveryHooks';
import { toast } from '../../stores/toastStore';
import { RecordPaymentForm } from './RecordPaymentForm';
import type { PaymentPreset } from './RecordPaymentForm';
import { PaymentRow } from './PaymentRow';

// Money received (Phase 10b): what's owed, driver's payments still to record, record a payment, and every payment
export default function Main() {
  const payments = paymentHooks.useList();
  const { data: invoices = [] } = invoiceHooks.useList();
  const { data: clients = [] } = clientHooks.useList();
  const { data: trips = [] } = tripHooks.useList();
  const record = paymentHooks.useRecord();
  const [recording, setRecording] = useState<{ clientId: string; preset?: PaymentPreset } | null>(null);
  const [choosing, setChoosing] = useState(false); // Record payment opened: choose the client

  const clientName = useMemo(() => new Map(clients.map((client) => [client.id, client.name])), [clients]);
  const owed = sumAmounts(invoices.map(invoiceDue));
  const credit = sumAmounts(invoices.map(invoiceCredit));
  // Driver's payments noted on a trip but not recorded yet (the work order had no invoice then)
  const toRecord = trips.filter((trip): trip is Trip & { payment: NonNullable<Trip['payment']> } => Boolean(trip.payment && !trip.payment.paymentId));
  const clientsOwing = clients.filter((client) => invoices.some((invoice) => invoice.clientId === client.id && invoiceDue(invoice) > 0));

  const toggleRecording = () => {
    if (choosing || recording) {
      setChoosing(false);
      setRecording(null);
    } else setChoosing(true);
  };

  const handleRecord = async (input: PaymentInput) => {
    try {
      await record.mutateAsync(input);
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Payment recorded');
    setRecording(null);
    setChoosing(false);
  };

  return (
    <Page title="Payments" icon={Banknote} actions={<IconButton icon={Plus} label="Record payment" active={choosing || Boolean(recording)} onClick={toggleRecording} />}>
      <Panel>
        <p className="text-sm text-accent-100">
          Owed to you: <span className="font-bold text-white">{formatEuro(owed)}</span>
          {credit > 0 && <span className="text-warning-300"> · client credit to move or refund {formatEuro(credit)}</span>}
        </p>
      </Panel>

      {/* Choose a client, then their unpaid invoices */}
      {(choosing || recording) && (
        <Section title="Record payment">
          {!recording && (
            <Field label="Client" hint="Clients with unpaid invoices">
              <Select
                placeholder="Choose…"
                options={clientsOwing.map((client) => ({ value: client.id, label: client.name }))}
                value=""
                onChange={(e) => e.target.value && setRecording({ clientId: e.target.value })}
              />
            </Field>
          )}
          {recording && (
            <>
              <p className="font-bold text-white">{clientName.get(recording.clientId) ?? 'Client'}</p>
              <RecordPaymentForm
                key={`${recording.clientId}-${recording.preset?.tripId ?? ''}`}
                clientId={recording.clientId}
                invoices={invoices.filter((invoice) => invoice.clientId === recording.clientId)}
                preset={recording.preset}
                submitting={record.isPending}
                onSubmit={handleRecord}
                onCancel={() => {
                  setRecording(null);
                  setChoosing(false);
                }}
              />
            </>
          )}
        </Section>
      )}

      {toRecord.length > 0 && (
        <Section title={`Driver’s payments to record (${toRecord.length})`}>
          <p className="text-xs text-muted-300">Taken on a trip before the work order had an invoice. Record each once its invoice is issued.</p>
          {toRecord.map((trip) => (
            <div key={trip.id} className="flex items-center gap-2 border-l-2 border-warning-400 pl-3">
              <Truck className="h-4 w-4 shrink-0 text-warning-300" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-bold">{clientName.get(trip.clientId) ?? 'Client'}</span>
                <span className="block text-xs text-muted-300">
                  {tripKindLabel(trip.kind)} {formatDate(trip.payment.at)} · {paymentMethodLabel(trip.payment.method)} {formatEuro(trip.payment.amount)}
                  {trip.payment.note && ` · ${trip.payment.note}`} ·{' '}
                  <Link to={`/work-orders/${trip.workOrderId}`} className="hover:text-accent-300">
                    work order
                  </Link>
                </span>
              </span>
              <Button
                variant="secondary"
                onClick={() =>
                  setRecording({
                    clientId: trip.clientId,
                    preset: { amount: trip.payment.amount, method: trip.payment.method, note: trip.payment.note || `Taken by ${trip.payment.by.name}`, tripId: trip.id },
                  })
                }
              >
                Record
              </Button>
            </div>
          ))}
        </Section>
      )}

      <Section title={`Payments${payments.data ? ` (${payments.data.length})` : ''}`}>
        {payments.isLoading && <LoadingState />}
        {payments.error && <ErrorState message={payments.error.message} onRetry={() => payments.refetch()} />}
        {payments.data?.length === 0 && <p className="text-muted-300">No payments recorded yet.</p>}
        {payments.data?.map((payment) => <PaymentRow key={payment.id} payment={payment} clientName={clientName.get(payment.clientId)} />)}
      </Section>
    </Page>
  );
}
