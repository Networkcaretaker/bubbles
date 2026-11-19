import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Image as ImageIcon, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Logo } from '../../types/label_image_interface';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { Field, FormActions, Input } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { LOGO_TYPES, MAX_IMAGE_BYTES, imageSize, isLogoType } from '../../functions/label_image_functions';
import type { ImageUpload } from '../../services/label_image_service';
import { logoHooks } from '../../hooks/labelImageHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

const ACCEPT = Object.keys(LOGO_TYPES).join(',');

// Checks a chosen file and measures it, or returns why it can't be used
async function readLogoFile(file: File): Promise<ImageUpload | string> {
  if (!isLogoType(file.type)) return 'Choose a PNG, JPEG or WebP image.';
  if (file.size > MAX_IMAGE_BYTES) return 'The image is too big: it must be under 2 MB.';
  try {
    return { file, ...(await imageSize(file)) };
  } catch (error) {
    return (error as Error).message;
  }
}

// A logo on white, in black and white as the label printer prints it
function LogoThumb({ url, className = 'h-16 w-24' }: { url: string; className?: string }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded bg-white p-1 ${className}`}>
      <img src={url} alt="" className="max-h-full max-w-full object-contain" style={{ filter: 'grayscale(1)' }} />
    </div>
  );
}

// Setup → Logos: images uploaded for labels (a label design can show one on the left). Black and white works best:
// the label printer prints black (and red on Brother's black/red roll).
export default function Main() {
  const logos = logoHooks.useList();
  const [adding, setAdding] = useState(false);

  return (
    <Page title="Logos" icon={ImageIcon} actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'Add logo'} active={adding} onClick={() => setAdding(!adding)} />}>
      {adding && (
        <Panel>
          <NewLogoForm onDone={() => setAdding(false)} />
        </Panel>
      )}
      {logos.isLoading && <LoadingState />}
      {logos.error && <ErrorState message={logos.error.message} onRetry={() => logos.refetch()} />}
      {logos.data?.length === 0 && !adding && (
        <EmptyState
          title="No logos yet"
          message="Upload a logo to show it on labels. PNG, JPEG or WebP, under 2 MB; black and white prints best."
          icon={ImageIcon}
          action={
            <Button icon={Plus} onClick={() => setAdding(true)}>
              Add logo
            </Button>
          }
        />
      )}
      {logos.data?.map((logo) => <LogoRow key={logo.id} logo={logo} />)}
    </Page>
  );
}

function NewLogoForm({ onDone }: { onDone: () => void }) {
  const create = logoHooks.useCreate();
  const [name, setName] = useState('');
  const [upload, setUpload] = useState<ImageUpload>();
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<string>();

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const result = await readLogoFile(file);
    if (typeof result === 'string') {
      setUpload(undefined);
      setPreview(undefined);
      return setError(result);
    }
    setError(undefined);
    setUpload(result);
    setPreview(URL.createObjectURL(file));
    if (!name.trim()) setName(file.name.replace(/\.[^.]+$/, ''));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the logo a name.');
    if (!upload) return setError('Choose the image file.');
    setError(undefined);
    try {
      await create.mutateAsync({ name: name.trim(), ...upload });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${name.trim()} saved`);
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-lg font-bold text-white">New logo</p>
      <Field label="Image" required hint="PNG, JPEG or WebP, under 2 MB. Black and white prints best.">
        <input type="file" accept={ACCEPT} onChange={chooseFile} className="block w-full text-sm text-accent-100 file:mr-3 file:rounded-md file:border-0 file:bg-accent-600 file:px-3 file:py-2 file:text-white" />
      </Field>
      {preview && upload && (
        <div className="flex items-center gap-3">
          <LogoThumb url={preview} className="h-24 w-36" />
          <p className="text-xs text-muted-300">
            {upload.widthPx} × {upload.heightPx} px
          </p>
        </div>
      )}
      <Field label="Name" required error={error}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lavafast" aria-invalid={Boolean(error)} />
      </Field>
      <FormActions onCancel={onDone} submitting={create.isPending} submitLabel="Save logo" />
    </form>
  );
}

function LogoRow({ logo }: { logo: Logo }) {
  const rename = logoHooks.useRename();
  const replace = logoHooks.useReplaceImage();
  const remove = logoHooks.useRemove();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(logo.name);

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await rename.mutateAsync({ id: logo.id, name });
    } catch {
      return;
    }
    toast.success('Name saved');
    setEditing(false);
  };

  const replaceImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = await readLogoFile(file);
    if (typeof result === 'string') return toast.error(result);
    try {
      await replace.mutateAsync({ id: logo.id, upload: result });
    } catch {
      return;
    }
    toast.success(`${logo.name}: new image saved. Labels using it show the new one.`);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({ title: `Delete ${logo.name}?`, message: 'This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(logo.id);
    } catch {
      return; // e.g. a label design uses it; the message is shown automatically
    }
    toast.success(`${logo.name} deleted`);
  };

  return (
    <Panel>
      <div className="flex items-center gap-3">
        <LogoThumb url={logo.image.url} />
        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={saveName} className="flex items-center gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Name" />
              <Button type="submit" loading={rename.isPending}>
                Save
              </Button>
              <IconButton icon={X} label="Cancel" onClick={() => (setEditing(false), setName(logo.name))} />
            </form>
          ) : (
            <>
              <p className="truncate font-bold text-white">{logo.name}</p>
              <p className="text-xs text-muted-300">
                {logo.image.widthPx} × {logo.image.heightPx} px
              </p>
            </>
          )}
        </div>
        {!editing && (
          <>
            <IconButton icon={Pencil} label={`Rename ${logo.name}`} onClick={() => setEditing(true)} />
            <IconButton icon={Upload} label={`New image for ${logo.name}`} onClick={() => fileInput.current?.click()} disabled={replace.isPending} />
            <IconButton icon={Trash2} label={`Delete ${logo.name}`} onClick={handleDelete} disabled={remove.isPending} />
          </>
        )}
        <input ref={fileInput} type="file" accept={ACCEPT} onChange={replaceImage} className="hidden" />
      </div>
    </Panel>
  );
}
