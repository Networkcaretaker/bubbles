import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { ExternalLink, Pencil, Plus, QrCode as QrCodeIcon, Trash2, X } from 'lucide-react';
import type { QrCode } from '../../types/label_image_interface';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { Field, FieldRow, FormActions, Input } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { MAX_QR_ADDRESS, QR_SIZE_PX, canvasToPng, qrAddress, shortAddress } from '../../functions/label_image_functions';
import { qrCodeHooks } from '../../hooks/labelImageHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// Setup → QR Codes: codes made from an address (e.g. lavafast.es) and saved as images, for labels to show on the left.
// They aren't linked to anything in the app.
export default function Main() {
  const qrCodes = qrCodeHooks.useList();
  const [adding, setAdding] = useState(false);

  return (
    <Page title="QR Codes" icon={QrCodeIcon} actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'New QR code'} active={adding} onClick={() => setAdding(!adding)} />}>
      {adding && (
        <Panel>
          <QrCodeForm onDone={() => setAdding(false)} />
        </Panel>
      )}
      {qrCodes.isLoading && <LoadingState />}
      {qrCodes.error && <ErrorState message={qrCodes.error.message} onRetry={() => qrCodes.refetch()} />}
      {qrCodes.data?.length === 0 && !adding && (
        <EmptyState
          title="No QR codes yet"
          message="Make a QR code from a website address, e.g. lavafast.es, to show it on labels."
          icon={QrCodeIcon}
          action={
            <Button icon={Plus} onClick={() => setAdding(true)}>
              New QR code
            </Button>
          }
        />
      )}
      {qrCodes.data?.map((qr) => <QrCodeRow key={qr.id} qr={qr} />)}
    </Page>
  );
}

// New, or editing `qr`. The code is drawn live as the address is typed and saved as a PNG.
function QrCodeForm({ qr, onDone }: { qr?: QrCode; onDone: () => void }) {
  const create = qrCodeHooks.useCreate();
  const update = qrCodeHooks.useUpdate();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(qr?.name ?? '');
  const [typed, setTyped] = useState(qr ? shortAddress(qr.address) : '');
  const [error, setError] = useState<string>();
  const address = qrAddress(typed);
  const changed = !qr || address !== qr.address;
  const saving = create.isPending || update.isPending;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the QR code a name, e.g. Lavafast website');
    if (!address) return setError('Type the address it opens, e.g. lavafast.es');
    if (address.length > MAX_QR_ADDRESS) return setError(`The address is too long for a label (${MAX_QR_ADDRESS} characters at most).`);
    setError(undefined);
    try {
      const png = changed && canvas.current ? await canvasToPng(canvas.current, QR_SIZE_PX) : undefined;
      if (qr) await update.mutateAsync({ id: qr.id, name, address, png });
      else await create.mutateAsync({ name, address, png: png as Blob });
    } catch (err) {
      if (!(err as { code?: string }).code) setError((err as Error).message); // Service errors are shown automatically
      return;
    }
    toast.success(`${name.trim()} saved`);
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-lg font-bold text-white">{qr ? `Edit ${qr.name}` : 'New QR code'}</p>
      <FieldRow>
        <Field label="Name" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lavafast website" aria-invalid={Boolean(error)} autoFocus={!qr} />
        </Field>
        <Field label="Address" required hint={address ? `Opens ${address}` : 'A website address, e.g. lavafast.es'}>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="lavafast.es" inputMode="url" autoCapitalize="none" spellCheck={false} />
        </Field>
      </FieldRow>
      <div className="flex items-center gap-3">
        <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded bg-white p-2">
          {address ? (
            // Drawn at full size for saving, shown smaller. Margin 2: the label's own white edge adds the rest.
            <QRCodeCanvas ref={canvas} value={address} size={QR_SIZE_PX} level="M" marginSize={2} bgColor="#ffffff" fgColor="#000000" style={{ width: 144, height: 144 }} />
          ) : (
            <QrCodeIcon className="h-12 w-12 text-black/20" />
          )}
        </div>
        <p className="text-xs text-muted-300">Scan it with a phone to check it opens the right page before saving.</p>
      </div>
      <FormActions onCancel={onDone} submitting={saving} submitLabel="Save QR code" />
    </form>
  );
}

function QrCodeRow({ qr }: { qr: QrCode }) {
  const remove = qrCodeHooks.useRemove();
  const [editing, setEditing] = useState(false);

  const handleDelete = async () => {
    const confirmed = await confirmDialog({ title: `Delete ${qr.name}?`, message: 'This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(qr.id);
    } catch {
      return; // e.g. a label design uses it; the message is shown automatically
    }
    toast.success(`${qr.name} deleted`);
  };

  if (editing) {
    return (
      <Panel>
        <QrCodeForm qr={qr} onDone={() => setEditing(false)} />
      </Panel>
    );
  }
  return (
    <Panel>
      <div className="flex items-center gap-3">
        <div className="shrink-0 rounded bg-white p-1">
          <img src={qr.image.url} alt={`QR code for ${qr.address}`} className="h-16 w-16" style={{ imageRendering: 'pixelated' }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-white">{qr.name}</p>
          <a href={qr.address} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-xs text-accent-300 hover:text-white">
            <span className="truncate">{shortAddress(qr.address)}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>
        <IconButton icon={Pencil} label={`Edit ${qr.name}`} onClick={() => setEditing(true)} />
        <IconButton icon={Trash2} label={`Delete ${qr.name}`} onClick={handleDelete} disabled={remove.isPending} />
      </div>
    </Panel>
  );
}
