import { AlertTriangle } from 'lucide-react';
import type { Batch } from '../../types/batch_interface';
import type { Service } from '../../types/service_interface';
import { NotSet } from '../../components/ui/States';
import { chargeByLabel, chargeByOf, formatBatchService, itemCount, loadServiceIdsOf, missingSize, missingSizeText } from '../../functions/batch_functions';
import { plural } from '../../functions/shared_functions';

interface ChargingSummaryProps {
  batch: Batch;
  serviceById: Map<string, Service>;
  size: string; // "2 loads · 6.5 kg", or '' when not entered
}

// How the batch is charged (Phase 8b): its size, charge by, the services worked out from its item lines, and extras.
// Missing loads or weight are flagged where they're needed.
export function ChargingSummary({ batch, serviceById, size }: ChargingSummaryProps) {
  const name = (id: string) => serviceById.get(id)?.name ?? 'Deleted service';
  const chargeBy = chargeByOf(batch);
  const lines = batch.itemLines ?? [];
  const extras = batch.extraServices ?? [];
  const isExtra = (serviceId: string) => extras.some((extra) => extra.serviceId === serviceId);
  const missing = missingSize(batch);
  // Per item instead of in the load: each service with the number of items it's charged on
  const perItem = chargeBy === 'item' && !batch.parentBatchId
    ? loadServiceIdsOf(lines).map((serviceId) => ({ serviceId, count: itemCount(lines.filter((line) => (line.loadServiceIds ?? []).includes(serviceId))) }))
    : [];

  return (
    <>
      <p>
        <span className="text-muted-300">Size:</span> {size || <NotSet>Loads and weight not entered</NotSet>}
      </p>
      <p>
        <span className="text-muted-300">Charge:</span> {chargeByLabel(batch)}
      </p>
      {missing.length > 0 && (
        <p className="flex items-center gap-1 text-warning-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {missingSizeText(missing)}: the in-the-load services can't be charged yet
        </p>
      )}
      {batch.parentBatchId && loadServiceIdsOf(lines).length > 0 && (
        <p className="text-muted-300">In-the-load services are charged on the main batch (its loads), not here.</p>
      )}
      {(batch.services ?? []).map((entry) => (
        <div key={entry.serviceId} className="flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3">
          <span className="min-w-0 truncate font-bold">
            {name(entry.serviceId)}
            {isExtra(entry.serviceId) && <span className="font-normal text-muted-300"> (extra)</span>}
          </span>
          <span className="shrink-0 text-accent-300">{formatBatchService(batch, entry)}</span>
        </div>
      ))}
      {perItem.map((entry) => (
        <div key={entry.serviceId} className="flex items-center justify-between gap-2 border-l-2 border-accent-400 pl-3">
          <span className="min-w-0 truncate font-bold">{name(entry.serviceId)}</span>
          <span className="shrink-0 text-accent-300">per item × {entry.count}</span>
        </div>
      ))}
      {(batch.services ?? []).length === 0 && perItem.length === 0 && (
        <p className="text-muted-300">
          {lines.length === 0 ? 'No services yet: they come from the item lines.' : `No in-the-load services on these ${plural(lines.length, 'line')}.`}
        </p>
      )}
    </>
  );
}
