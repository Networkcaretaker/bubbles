import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Batch } from '../../types/batch_interface';
import type { Outsourcing } from '../../types/outsourcing_interface';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { itemCount, itemLineLabel, needsIroning } from '../../functions/batch_functions';
import { plural, toWholeNumber } from '../../functions/shared_functions';
import { toDayString } from '../../functions/work_order_functions';
import { itemHooks, serviceHooks } from '../../hooks/catalogHooks';
import { outsourcingHooks } from '../../hooks/outsourcingHooks';
import { useCurrentUserRef } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';

const REST_OPTIONS = [
  { value: 'waiting', label: 'Still at the vendor' },
  { value: 'lost', label: 'Not coming back' },
];
const NEXT_OPTIONS = [
  { value: 'pack', label: 'Nothing: ready to pack' },
  { value: 'iron', label: 'Our ironing' },
];

// Back from vendor (James, 2026-12-14): how many of each item came back, and whether they need our ironing. All back, or
// the rest isn't coming: the batch moves on (Dried, for packing, or Ready to iron) and the record is closed. Otherwise
// the counts are saved and the batch stays at the vendor until the rest comes.
export function CheckInForm({ record, batch, onDone, onCancel }: { record: Outsourcing; batch: Batch; onDone: () => void; onCancel: () => void }) {
  const { data: items = [] } = itemHooks.useList();
  const { data: services = [] } = serviceHooks.useList();
  const checkIn = outsourcingHooks.useCheckIn();
  const me = useCurrentUserRef();
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const lines = batch.itemLines ?? [];
  const partly = record.returnedCount !== null;
  const before = new Map((record.sentLines ?? []).map((line) => [line.id, line.returned ?? 0]));

  // Everything is filled in as back, to change what isn't
  const [counts, setCounts] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((line) => [line.id, String(line.quantity)])));
  const [day, setDay] = useState(toDayString(new Date()));
  const [rest, setRest] = useState('waiting');
  const [next, setNext] = useState<string | null>(null); // Not chosen yet: from the batch's services
  const suggested = needsIroning(batch, new Map(services.map((service) => [service.id, service]))) ? 'iron' : 'pack';

  const countOf = (id: string) => toWholeNumber(counts[id] ?? '');
  const bad = (line: (typeof lines)[number]) => {
    const count = countOf(line.id);
    return count === null || count < 0 || count > line.quantity;
  };
  const valid = !lines.some(bad);
  const back = lines.reduce((sum, line) => sum + (countOf(line.id) ?? 0), 0);
  const missing = itemCount(lines) - back;
  const closes = missing === 0 || rest === 'lost';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || back === 0 || !day) return;
    let result;
    try {
      result = await checkIn.mutateAsync({
        id: record.id,
        values: {
          returned: Object.fromEntries(lines.map((line) => [line.id, countOf(line.id) ?? 0])),
          closeMissing: rest === 'lost',
          ironing: (next ?? suggested) === 'iron',
          returnedDate: day,
          returnedBy: me,
        },
      });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(result === 'waiting' ? `${plural(back, 'item')} back; still waiting for ${missing}` : (next ?? suggested) === 'iron' ? 'Back from the vendor: Ready to iron' : 'Back from the vendor: ready to pack');
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-lg border border-accent-500/30 bg-brand-900/30 p-3">
      <p className="font-bold text-white">How many came back{partly ? ', in all' : ''}?</p>
      {lines.map((line) => (
        <div key={line.id} className="flex items-center gap-3">
          <label htmlFor={`back-${line.id}`} className="min-w-0 flex-1">
            <span className="block truncate font-bold text-white">{itemLineLabel(line, itemById)}</span>
            <span className="block text-xs text-muted-300">
              {line.quantity} went out{before.get(line.id) ? `, ${before.get(line.id)} back before` : ''}
            </span>
          </label>
          <Input
            id={`back-${line.id}`}
            type="number"
            min={0}
            max={line.quantity}
            inputMode="numeric"
            value={counts[line.id] ?? ''}
            onChange={(e) => setCounts({ ...counts, [line.id]: e.target.value })}
            aria-invalid={bad(line)}
            className="!w-24"
          />
        </div>
      ))}
      {!valid && <p className="text-xs text-danger-300">Each count must be a whole number, no more than went out.</p>}
      {valid && back === 0 && <p className="text-xs text-muted-300">Enter at least 1 item to check in.</p>}
      {valid && missing > 0 && back > 0 && (
        <Field label={`The other ${missing === 1 ? 'item' : missing}`} hint={rest === 'lost' ? `Taken off ${missing === 1 ? 'the batch, so it isn’t' : 'the batch, so they aren’t'} packed or charged` : 'The batch waits until everything is back'}>
          <Select options={REST_OPTIONS} value={rest} onChange={(e) => setRest(e.target.value)} />
        </Field>
      )}
      {closes && (
        <FieldRow>
          <Field label="What do they need now?">
            <Select options={NEXT_OPTIONS} value={next ?? suggested} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Came back on">
            <Input type="date" min={record.sentDate ?? undefined} max={toDayString(new Date())} value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
        </FieldRow>
      )}
      <FormActions onCancel={onCancel} submitting={checkIn.isPending} submitLabel={closes ? 'Check in' : 'Save what came back'} />
    </form>
  );
}
