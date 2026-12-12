import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Layers2, Shirt, Trash2, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import { formatSetLine } from '../../functions/item_set_functions';
import { batchPieceCount, batchSetPieceCount, batchesText } from '../../functions/batch_set_functions';
import { batchColourLabel } from '../../functions/batch_functions';
import { plural } from '../../functions/shared_functions';
import { batchSetHooks, itemHooks, itemSetHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import type { BatchSetBatch } from '../../types/batch_set_interface';
import { BatchSetBatchesForm, BatchSetDetailsForm } from './Form';
import type { BatchSetDetailsValues } from './Form';

// A batch set's page: details, its batches (in order, each with its items), notes
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const setQuery = batchSetHooks.useOne(id);
  const set = setQuery.data;
  const { data: items = [] } = itemHooks.useList();
  const { data: itemSets = [] } = itemSetHooks.useList();
  const updateSet = batchSetHooks.useUpdate();
  const removeSet = batchSetHooks.useRemove();
  const createSet = batchSetHooks.useCreate();
  const { editing, setEditing, editButton } = useSectionEditing<'details' | 'batches'>();
  const [copying, setCopying] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const backButton = <IconButton icon={ArrowLeft} label="Back to batch sets" onClick={() => navigate('/batch-sets')} />;

  if (setQuery.isLoading) {
    return (
      <BasePage title="Batch Set" icon={Layers2} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (setQuery.error || !set) {
    return (
      <BasePage title="Batch Set" icon={Layers2} actions={backButton}>
        <ErrorState message={setQuery.error?.message ?? 'Batch set not found.'} onRetry={() => setQuery.refetch()} />
      </BasePage>
    );
  }

  const active = set.status === 'active';
  const pieces = batchSetPieceCount(set);
  const summary = `${batchesText(set.batches.length)} · ${plural(pieces, 'piece')}`;

  const save = async (changes: BatchSetDetailsValues | { batches: BatchSetBatch[] }, message: string) => {
    try {
      await updateSet.mutateAsync({ id: set.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${set.name}?`,
      message: 'This can’t be undone. Batches already made from it stay as they are. To stop offering it but keep it, set it to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeSet.mutateAsync(set.id);
    } catch {
      return;
    }
    toast.success(`${set.name} deleted`);
    navigate('/batch-sets');
  };

  // A copy takes the new name and status, and the same batches; notes stay with the original
  const handleCopy = async (details: BatchSetDetailsValues) => {
    let created;
    try {
      created = await createSet.mutateAsync({ ...details, batches: set.batches, itemIds: set.itemIds ?? [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} created from ${set.name}`);
    setCopying(false);
    setEditing(null);
    navigate(`/batch-sets/${created.id}`);
  };

  if (copying) {
    return (
      <BasePage title={`Copy of ${set.name}`} icon={Layers2} actions={<IconButton icon={X} label="Cancel copy" active onClick={() => setCopying(false)} />}>
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New batch set</p>
            <p className="text-xs text-accent-200">Copies the {summary} from {set.name}. You can change them on the new set afterwards.</p>
            <BatchSetDetailsForm
              initial={{ name: `${set.name} (copy)`, status: set.status }}
              onSubmit={handleCopy}
              onCancel={() => setCopying(false)}
              submitLabel="Create copy"
              submitting={createSet.isPending}
            />
          </div>
        </Panel>
      </BasePage>
    );
  }

  return (
    <BasePage
      title={set.name}
      icon={Layers2}
      actions={
        <>
          <IconButton icon={Copy} label="Copy batch set" onClick={() => setCopying(true)} />
          <IconButton icon={Trash2} label="Delete batch set" onClick={handleDelete} disabled={removeSet.isPending} />
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={set.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{set.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">Batch set · {summary}</p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      <Section title="Details" actions={editButton('details', 'Edit batch set')}>
        {editing === 'details' ? (
          <BatchSetDetailsForm
            initial={{ name: set.name, status: set.status }}
            onSubmit={(values) => save(values, 'Batch set saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSet.isPending}
          />
        ) : (
          <p>
            <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
          </p>
        )}
      </Section>

      <Section title={`Batches${set.batches.length ? ` (${set.batches.length})` : ''}`} actions={editButton('batches', 'Edit batches')}>
        {editing === 'batches' ? (
          <BatchSetBatchesForm
            initial={set.batches}
            items={items}
            itemSets={itemSets}
            onSubmit={(batches) => save({ batches }, 'Batches saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSet.isPending}
          />
        ) : set.batches.length === 0 ? (
          <p className="text-muted-300">No batches yet. Tap the pencil to add them, e.g. Master Cabin with Super King Duvet × 1, Pillow Cover × 4.</p>
        ) : (
          set.batches.map((batch, index) => (
            <div key={index} className="space-y-1 border-l-2 border-accent-400 pl-3">
              <p className="font-bold text-white">
                {`B${index + 1} ${batch.name}`}
                <span className="font-normal text-muted-300">
                  {[batch.colour ? ` · ${batchColourLabel(batch.colour)}` : '', ` · ${plural(batchPieceCount(batch), 'piece')}`].join('')}
                </span>
              </p>
              {batch.lines.length === 0 && <p className="text-xs text-muted-300">No items</p>}
              {batch.lines.map((line, lineIndex) => (
                <Link key={lineIndex} to={`/items/${line.itemId}`} className="flex items-center gap-2 text-sm hover:text-accent-300">
                  <Shirt className="h-3 w-3 shrink-0" />
                  <span>{formatSetLine(line, itemById)}</span>
                </Link>
              ))}
            </div>
          ))
        )}
      </Section>

      <NotesSection collection="batch-sets" record={set} placeholder="e.g. Used for the Sunseeker 76s in Port Adriano" />

      <RecordSection timestamp={set.timestamp} createdBy={set.createdBy} updatedBy={set.updatedBy} />
    </BasePage>
  );
}
