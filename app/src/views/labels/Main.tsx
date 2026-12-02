import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Pencil, Plus, Star, Tag, X } from 'lucide-react';
import type { LabelDesign, LabelKind } from '../../types/label_interface';
import { Page } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { LabelPreview } from '../../components/labels/LabelPreview';
import { LABEL_KIND_OPTIONS, SAMPLE_LABEL_DATA, isDefaultDesign, isSpace, labelImageFields, labelImageOf, usesJobTypes } from '../../functions/label_functions';
import { labelHooks } from '../../hooks/labelHooks';
import { JOB_TYPE_OPTIONS } from '../../functions/client_functions';
import { toast } from '../../stores/toastStore';

// Setup → Labels: every design by kind (the built-in one, then your own), each with a preview. New labels start
// simple; Clone copies any design. Each kind's Default is used when printing unless another is picked.
export default function Main() {
  const navigate = useNavigate();
  const designs = labelHooks.useList();
  const createDesign = labelHooks.useCreate();
  const setDefault = labelHooks.useSetDefault();
  const [adding, setAdding] = useState(false);

  const all = designs.data ?? [];

  const clone = async (design: LabelDesign) => {
    let created;
    try {
      created = await createDesign.mutateAsync({
        name: `${design.name} (copy)`,
        kind: design.kind,
        widthMm: design.widthMm,
        heightMm: design.heightMm,
        lines: design.lines,
        description: design.description,
        ...labelImageFields(labelImageOf(design)),
      });
    } catch {
      return;
    }
    toast.success(`${created.name} made`);
    navigate(`/labels/${created.id}`);
  };

  const makeDefault = async (design: LabelDesign) => {
    try {
      await setDefault.mutateAsync(design.id);
    } catch {
      return;
    }
    toast.success(`${design.name} is now the default`);
  };

  return (
    <Page title="Labels" icon={Tag} actions={<IconButton icon={adding ? X : Plus} label={adding ? 'Cancel' : 'New label'} active={adding} onClick={() => setAdding(!adding)} />}>
      {adding && (
        <Panel>
          <NewLabelForm
            onCancel={() => setAdding(false)}
            submitting={createDesign.isPending}
            onSubmit={async ({ name, kind }) => {
              let created;
              try {
                created = await createDesign.mutateAsync({ name, kind });
              } catch {
                return;
              }
              toast.success(`${created.name} made. Add its lines below.`);
              navigate(`/labels/${created.id}`);
            }}
          />
        </Panel>
      )}

      {designs.isLoading && <LoadingState />}
      {designs.error && <ErrorState message={designs.error.message} onRetry={() => designs.refetch()} />}

      {LABEL_KIND_OPTIONS.map((kind) => {
        const ofKind = all.filter((design) => design.kind === kind.value);
        if (ofKind.length === 0) return null;
        return (
          <Section key={kind.value} title={`${kind.label}${ofKind.length > 1 ? ` (${ofKind.length})` : ''}`}>
            <p className="text-muted-300">{kind.description}</p>
            {ofKind.map((design) => {
              const isDefault = isDefaultDesign(design, all);
              const textLines = design.lines.filter((line) => !isSpace(line)).length;
              return (
                <div key={design.id} className="space-y-2 border-t border-accent-500/20 pt-2 first-of-type:border-t-0">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <Link to={`/labels/${design.id}`} className="font-bold hover:text-accent-300">
                          {design.name}
                        </Link>
                        {isDefault && <Badge tone="success">Default</Badge>}
                        {design.builtIn && <Badge tone="muted">{design.timestamp ? 'Built-in, edited' : 'Built-in'}</Badge>}
                      </p>
                      <p className="text-xs text-muted-300">
                        {design.widthMm} × {design.heightMm} mm · {textLines} {textLines === 1 ? 'line' : 'lines'}
                        {{ logo: ' · logo', qr: ' · QR code', none: '' }[labelImageOf(design)?.source ?? 'none']}
                      </p>
                      {design.description && <p className="whitespace-pre-line text-sm text-accent-100">{design.description}</p>}
                      {usesJobTypes(design.kind) && design.jobTypes && design.jobTypes.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-1">
                          {JOB_TYPE_OPTIONS.filter((option) => design.jobTypes?.includes(option.value)).map((option) => (
                            <Badge key={option.value} tone="muted">
                              {option.label}
                            </Badge>
                          ))}
                        </p>
                      )}
                    </div>
                    {!isDefault && <IconButton icon={Star} label={`Make ${design.name} the default`} onClick={() => makeDefault(design)} disabled={setDefault.isPending} />}
                    <IconButton icon={Copy} label={`Clone ${design.name}`} onClick={() => clone(design)} disabled={createDesign.isPending} />
                    <Link to={`/labels/${design.id}`} aria-label={`Edit ${design.name}`} className="rounded p-1 text-accent-300 hover:text-white">
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </div>
                  <div className="overflow-x-auto">
                    <Link to={`/labels/${design.id}`} className="inline-block">
                      <LabelPreview design={design} data={SAMPLE_LABEL_DATA} pxPerMm={3} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </Section>
        );
      })}
    </Page>
  );
}

// New label: a name and a kind (which decides the fields it can show). It starts with one line, ready to build on.
function NewLabelForm({ onSubmit, onCancel, submitting }: { onSubmit: (values: { name: string; kind: LabelKind }) => Promise<void>; onCancel: () => void; submitting: boolean }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<LabelKind>('package');
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the label a name, e.g. Large package label');
    setError(undefined);
    await onSubmit({ name: name.trim(), kind });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <p className="text-lg font-bold text-white">New label</p>
      <FieldRow>
        <Field label="Name" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(error)} autoFocus />
        </Field>
        <Field label="Kind" hint={LABEL_KIND_OPTIONS.find((option) => option.value === kind)?.description}>
          <Select options={LABEL_KIND_OPTIONS} value={kind} onChange={(e) => setKind(e.target.value as LabelKind)} />
        </Field>
      </FieldRow>
      <p className="text-xs text-muted-300">It starts with one line at 62 × 29 mm (the printer's labels). To start from an existing design, use Clone on it instead.</p>
      <FormActions onCancel={onCancel} submitting={submitting} submitLabel="Create label" />
    </form>
  );
}
