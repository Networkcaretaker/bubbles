import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Batch } from '../../types/batch_interface';
import type { CatalogItem } from '../../types/item_interface';
import { Choice, Field, FormActions, Input, Select } from '../../components/ui/Form';
import { plural, toWholeNumber } from '../../functions/shared_functions';
import { groupItemLines, itemLineLabel, itemLineName } from '../../functions/batch_functions';
import type { LineMove } from '../../functions/batch_functions';
import { HANG_DRY_DAY_OPTIONS } from '../../functions/process_step_functions';
import { userHooks, useCurrentUser } from '../../hooks/userHooks';

export interface HangDryValues {
  moves: LineMove[]; // How many of each line to hang dry
  allOfIt: boolean; // Every item in the batch: hang dry the batch itself, no sub-batch
  days: number;
  operator: { uid: string; name: string };
}

interface HangDryFormProps {
  batch: Batch;
  items: Map<string, CatalogItem>;
  onSubmit: (values: HangDryValues) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
}

// Hang dry some (or all) of a batch's items: choose how many of each line. Items set to "Hang" in the catalogue are
// filled in. Makes a "Hang drying" sub-batch and starts its hang dry step in one go; the rest carries on.
export function HangDryForm({ batch, items, onSubmit, onCancel, submitting }: HangDryFormProps) {
  const { data: users = [] } = userHooks.useList();
  const { data: me } = useCurrentUser();
  const lines = batch.itemLines ?? [];
  const [counts, setCounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((line) => [line.id, items.get(line.itemId)?.drying === 'hang' ? String(line.quantity) : ''])),
  );
  const [days, setDays] = useState<'1' | '2'>('1');
  const [operatorId, setOperatorId] = useState('');
  const [error, setError] = useState<string>();

  const moves = lines.map((line) => ({ lineId: line.id, quantity: toWholeNumber(counts[line.id] ?? '') ?? 0 }));
  const total = moves.reduce((sum, move) => sum + move.quantity, 0);
  const hangItems = lines.filter((line) => items.get(line.itemId)?.drying === 'hang').length;
  const operator = users.find((user) => user.id === (operatorId || me?.id)) ?? me;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const tooMany = lines.find((line) => (moves.find((m) => m.lineId === line.id)?.quantity ?? 0) > line.quantity);
    if (tooMany) return setError(`There are only ${tooMany.quantity} of ${itemLineName(tooMany, items)}.`);
    if (total === 0) return setError('Enter how many of each item to hang dry.');
    if (!operator) return setError('Choose who did it.');
    setError(undefined);
    const allOfIt = lines.every((line) => moves.find((m) => m.lineId === line.id)?.quantity === line.quantity);
    await onSubmit({ moves: moves.filter((move) => move.quantity > 0), allOfIt, days: Number(days), operator: { uid: operator.id, name: operator.name } });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-xs text-muted-300">
        {hangItems > 0 ? 'Items set to "Hang" in the catalogue are filled in. ' : ''}The rest of the batch carries on; these go into a
        "Hang drying" sub-batch and come back to it when they're dry.
      </p>
      {groupItemLines(lines).map(({ group, lines: groupLines }) => (
        <div key={group || '(none)'} className="space-y-1">
          {group && <p className="text-xs font-bold uppercase tracking-wide text-accent-300">{group}</p>}
          {groupLines.map((line) => (
            <label key={line.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate">
                {itemLineLabel(line, items)}
                {items.get(line.itemId)?.drying === 'hang' && <span className="text-xs text-accent-300"> · hang</span>}
              </span>
              <Input
                type="number"
                min={0}
                max={line.quantity}
                inputMode="numeric"
                className="!w-20 text-right"
                value={counts[line.id] ?? ''}
                placeholder="0"
                onChange={(e) => setCounts({ ...counts, [line.id]: e.target.value })}
                aria-label={`How many ${itemLineLabel(line, items)} to hang dry`}
              />
              <span className="w-12 shrink-0 text-muted-300">of {line.quantity}</span>
            </label>
          ))}
        </div>
      ))}
      <Choice label="Should be dry in" options={[...HANG_DRY_DAY_OPTIONS]} value={days} onChange={setDays} />
      <Field label="Who">
        <Select options={users.map((user) => ({ value: user.id, label: user.name }))} value={operatorId || me?.id || ''} onChange={(e) => setOperatorId(e.target.value)} />
      </Field>
      {error && <p className="text-xs text-danger-300">{error}</p>}
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel={`Hang dry ${plural(total, 'item')}`} />
    </form>
  );
}
