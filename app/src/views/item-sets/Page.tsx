import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, Copy, Shirt, Trash2, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import { itemCategoryLabel } from '../../functions/catalog_functions';
import { formatSetLine, setPieceCount } from '../../functions/item_set_functions';
import { plural } from '../../functions/shared_functions';
import { itemHooks, itemSetHooks } from '../../hooks/catalogHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import type { ItemSetLine } from '../../types/item_set_interface';
import { ItemSetDetailsForm, ItemSetLinesForm } from './Form';
import type { ItemSetDetailsValues } from './Form';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const setQuery = itemSetHooks.useOne(id);
  const set = setQuery.data;
  const { data: items = [] } = itemHooks.useList();
  const updateSet = itemSetHooks.useUpdate();
  const removeSet = itemSetHooks.useRemove();
  const createSet = itemSetHooks.useCreate();
  const { editing, setEditing, editButton } = useSectionEditing<'details' | 'items'>();
  const [copying, setCopying] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const backButton = <IconButton icon={ArrowLeft} label="Back to item sets" onClick={() => navigate('/item-sets')} />;

  if (setQuery.isLoading) {
    return (
      <BasePage title="Item Set" icon={Boxes} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (setQuery.error || !set) {
    return (
      <BasePage title="Item Set" icon={Boxes} actions={backButton}>
        <ErrorState message={setQuery.error?.message ?? 'Item set not found.'} onRetry={() => setQuery.refetch()} />
      </BasePage>
    );
  }

  const active = set.status === 'active';
  const pieces = setPieceCount(set);

  const save = async (changes: ItemSetDetailsValues | { lines: ItemSetLine[] }, message: string) => {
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
      message: 'This can’t be undone. To stop offering it but keep it, set it to Inactive instead.',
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
    navigate('/item-sets');
  };

  // A copy takes the new name, category and status, and the same items; notes stay with the original
  const handleCopy = async (details: ItemSetDetailsValues) => {
    let created;
    try {
      created = await createSet.mutateAsync({ ...details, lines: set.lines, itemIds: set.itemIds ?? [], notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} created from ${set.name}`);
    setCopying(false);
    setEditing(null);
    navigate(`/item-sets/${created.id}`);
  };

  if (copying) {
    return (
      <BasePage
        title={`Copy of ${set.name}`}
        icon={Boxes}
        actions={<IconButton icon={X} label="Cancel copy" active onClick={() => setCopying(false)} />}
      >
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New item set</p>
            <p className="text-xs text-accent-200">
              Copies the {plural(set.lines.length, 'item line')} ({plural(pieces, 'piece')}) from {set.name}. You can change them on the new set afterwards.
            </p>
            <ItemSetDetailsForm
              initial={{ name: `${set.name} (copy)`, category: set.category, status: set.status }}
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
      icon={Boxes}
      actions={
        <>
          <IconButton icon={Copy} label="Copy item set" onClick={() => setCopying(true)} />
          <IconButton icon={Trash2} label="Delete item set" onClick={handleDelete} disabled={removeSet.isPending} />
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={set.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{set.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">
              Item set · {itemCategoryLabel(set.category)} · {plural(pieces, 'piece')}
            </p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      <Section title="Details" actions={editButton('details', 'Edit item set')}>
        {editing === 'details' ? (
          <ItemSetDetailsForm
            initial={{ name: set.name, category: set.category, status: set.status }}
            onSubmit={(values) => save(values, 'Item set saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSet.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Category:</span> {itemCategoryLabel(set.category)}
            </p>
            <p>
              <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
            </p>
          </>
        )}
      </Section>

      <Section title={`Items${set.lines.length ? ` (${plural(pieces, 'piece')})` : ''}`} actions={editButton('items', 'Edit items')}>
        {editing === 'items' ? (
          <ItemSetLinesForm
            initial={set.lines}
            category={set.category}
            items={items}
            onSubmit={(lines) => save({ lines }, 'Items saved')}
            onCancel={() => setEditing(null)}
            submitting={updateSet.isPending}
          />
        ) : set.lines.length === 0 ? (
          <p className="text-muted-300">No items yet. Tap the pencil to add them, e.g. Super King Duvet × 1, Large Pillow Cover × 4.</p>
        ) : (
          set.lines.map((line, index) => (
            <Link key={index} to={`/items/${line.itemId}`} className="flex items-center gap-2 hover:text-accent-300">
              <Shirt className="h-3 w-3 shrink-0" />
              <span>{formatSetLine(line, itemById)}</span>
            </Link>
          ))
        )}
      </Section>

      <NotesSection collection="item-sets" record={set} placeholder="e.g. Used by most villas in Port Adriano" />

      <RecordSection timestamp={set.timestamp} createdBy={set.createdBy} updatedBy={set.updatedBy} />
    </BasePage>
  );
}
