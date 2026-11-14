import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Droplets, FlaskConical, Pencil, Trash2, X } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesForm } from '../../components/forms/NotesForm';
import type { WashProgram } from '../../types/wash_program_interface';
import { formatWashSettings, takenDefaults } from '../../functions/washing_functions';
import { itemCategoryLabel } from '../../functions/catalog_functions';
import { productHooks, washProgramHooks } from '../../hooks/washingHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { WashProgramDefaultsForm, WashProgramDetailsForm, WashProgramProductsForm } from './Form';
import type { WashProgramDetailsValues } from './Form';

type EditingSection = 'details' | 'products' | 'defaults' | 'notes' | null;

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const programQuery = washProgramHooks.useOne(id);
  const program = programQuery.data;
  const { data: programs = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const updateProgram = washProgramHooks.useUpdate();
  const removeProgram = washProgramHooks.useRemove();
  const createProgram = washProgramHooks.useCreate();
  const [editing, setEditing] = useState<EditingSection>(null);
  const [copying, setCopying] = useState(false);

  const backButton = <IconButton icon={ArrowLeft} label="Back to wash programs" onClick={() => navigate('/wash-programs')} />;

  if (programQuery.isLoading) {
    return (
      <BasePage title="Wash Program" icon={Droplets} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (programQuery.error || !program) {
    return (
      <BasePage title="Wash Program" icon={Droplets} actions={backButton}>
        <ErrorState message={programQuery.error?.message ?? 'Wash program not found.'} onRetry={() => programQuery.refetch()} />
      </BasePage>
    );
  }

  const productById = new Map(products.map((product) => [product.id, product]));

  // Saves one section's changes and closes its form
  const save = async (changes: Partial<Omit<WashProgram, 'id' | 'timestamp' | 'createdBy'>>, message: string) => {
    try {
      await updateProgram.mutateAsync({ id: program.id, changes });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(message);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${program.name}?`,
      message: 'This can’t be undone. To stop using it but keep its history, set it to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeProgram.mutateAsync(program.id);
    } catch {
      return;
    }
    toast.success(`${program.name} deleted`);
    navigate('/wash-programs');
  };

  // Pencil / close button for a section's header
  const editButton = (section: Exclude<EditingSection, null>, label: string) => (
    <IconButton
      icon={editing === section ? X : Pencil}
      label={editing === section ? 'Cancel' : label}
      active={editing === section}
      onClick={() => setEditing(editing === section ? null : section)}
    />
  );

  const detailsInitial: WashProgramDetailsValues = {
    name: program.name,
    status: program.status,
    cycle: program.cycle ?? '',
    temperature: program.temperature ?? null,
    spin: program.spin ?? null,
    minutes: program.minutes ?? null,
  };

  // Copy: a new program with these settings (editable) plus the same products and notes.
  // Defaults aren't copied, as each category can only have one default program.
  const handleCopy = async (details: WashProgramDetailsValues) => {
    let created;
    try {
      created = await createProgram.mutateAsync({ ...details, products: program.products, defaultFor: [], notes: program.notes ?? '' });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} created from ${program.name}`);
    setCopying(false);
    setEditing(null);
    navigate(`/wash-programs/${created.id}`);
  };

  if (copying) {
    return (
      <BasePage
        title={`Copy of ${program.name}`}
        icon={Droplets}
        actions={<IconButton icon={X} label="Cancel copy" active onClick={() => setCopying(false)} />}
      >
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New wash program</p>
            <p className="text-xs text-accent-200">
              Copies the settings below, plus the products and notes from {program.name}. "Default for" isn't copied, as each
              category can only have one default program.
            </p>
            <WashProgramDetailsForm
              initial={{ ...detailsInitial, name: `${program.name} (copy)` }}
              onSubmit={handleCopy}
              onCancel={() => setCopying(false)}
              submitLabel="Create copy"
              submitting={createProgram.isPending}
            />
          </div>
        </Panel>
      </BasePage>
    );
  }

  const active = program.status === 'active';
  const notSet = <span className="text-muted-300">Not set</span>;
  const defaultFor = program.defaultFor ?? [];

  return (
    <BasePage
      title={program.name}
      icon={Droplets}
      actions={
        <>
          <IconButton icon={Copy} label="Copy wash program" onClick={() => setCopying(true)} />
          <IconButton icon={Trash2} label="Delete wash program" onClick={handleDelete} disabled={removeProgram.isPending} />
          {backButton}
        </>
      }
    >
      {/* Summary */}
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={program.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{program.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">{formatWashSettings(program) || program.cycle}</p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      {/* Details */}
      <Section title="Details" actions={editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <WashProgramDetailsForm
            initial={detailsInitial}
            onSubmit={(values) => save(values, 'Details saved')}
            onCancel={() => setEditing(null)}
            submitting={updateProgram.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Status:</span> {active ? 'Active' : 'Inactive'}
            </p>
            <p>
              <span className="text-muted-300">Cycle:</span> {program.cycle || notSet}
            </p>
            <p>
              <span className="text-muted-300">Temperature:</span> {program.temperature !== null && program.temperature !== undefined ? `${program.temperature}°C` : notSet}
            </p>
            <p>
              <span className="text-muted-300">Spin:</span> {program.spin ? `${program.spin} rpm` : notSet}
            </p>
            <p>
              <span className="text-muted-300">Duration:</span> {program.minutes ? `about ${program.minutes} min` : notSet}
            </p>
          </>
        )}
      </Section>

      {/* Products */}
      <Section title="Products" actions={editButton('products', 'Edit products')}>
        {editing === 'products' ? (
          <WashProgramProductsForm
            initial={program.products ?? []}
            products={products}
            onSubmit={(list) => save({ products: list }, 'Products saved')}
            onCancel={() => setEditing(null)}
            submitting={updateProgram.isPending}
          />
        ) : !program.products?.length ? (
          <p className="text-muted-300">No products yet. Use the pencil to add them.</p>
        ) : (
          program.products.map((entry) => {
            const product = productById.get(entry.productId);
            return (
              <div key={entry.productId} className="flex items-center gap-2">
                <FlaskConical className="h-3 w-3 shrink-0" />
                {product ? (
                  <Link to={`/products/${product.id}`} className="font-bold hover:text-accent-300">
                    {product.name}
                  </Link>
                ) : (
                  <span className="text-muted-300">Unknown product</span>
                )}
                {entry.amount && <span className="text-muted-300">· {entry.amount}</span>}
              </div>
            );
          })
        )}
      </Section>

      {/* Default for item categories */}
      <Section title="Default for" actions={editButton('defaults', 'Edit defaults')}>
        {editing === 'defaults' ? (
          <WashProgramDefaultsForm
            initial={defaultFor}
            taken={takenDefaults(programs, program.id)}
            onSubmit={(categories) => save({ defaultFor: categories }, 'Defaults saved')}
            onCancel={() => setEditing(null)}
            submitting={updateProgram.isPending}
          />
        ) : defaultFor.length === 0 ? (
          <p className="text-muted-300">Not the default for any item category.</p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {defaultFor.map((category) => (
              <Badge key={category}>{itemCategoryLabel(category)}</Badge>
            ))}
          </div>
        )}
        <p className="pt-1 text-muted-300">Batches of these items will suggest this program. A Client Job can override it.</p>
      </Section>

      {/* Notes */}
      <Section title="Notes" actions={editButton('notes', 'Edit notes')}>
        {editing === 'notes' ? (
          <NotesForm
            placeholder="e.g. Pre-soak heavily stained items"
            initial={program.notes ?? ''}
            onSubmit={(notes) => save({ notes }, 'Notes saved')}
            onCancel={() => setEditing(null)}
            submitting={updateProgram.isPending}
          />
        ) : program.notes ? (
          <p className="whitespace-pre-wrap">{program.notes}</p>
        ) : (
          <p className="text-muted-300">No notes.</p>
        )}
      </Section>

      <RecordSection timestamp={program.timestamp} createdBy={program.createdBy} />
    </BasePage>
  );
}
