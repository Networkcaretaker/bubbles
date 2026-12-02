import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, MoveVertical, Plus, Printer, RotateCcw, Star, Tag, Trash2 } from 'lucide-react';
import type { JobType } from '../../types/client_interface';
import type { LabelColour, LabelDesign, LabelField, LabelLine, LabelTextSize, LabelWeight } from '../../types/label_interface';
import { Badge } from '../../components/ui/Badge';
import { Page as BasePage } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { CheckChip, Field, FieldRow, FormActions, Input, Select, Textarea } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { LabelPreview } from '../../components/labels/LabelPreview';
import { LabelPrintSheet } from '../../components/labels/LabelPrint';
import { labelPageSize, useLabelPrint } from '../../hooks/useLabelPrint';
import {
  DEFAULT_LABEL_DESIGNS,
  FIELDS_FOR_KIND,
  LABEL_COLOUR_OPTIONS,
  LABEL_FIELD_OPTIONS,
  LABEL_KIND_OPTIONS,
  LABEL_TEXT_SIZE_OPTIONS,
  LABEL_WEIGHT_OPTIONS,
  SPACE_SIZE_OPTIONS,
  isSpace,
  lineColour,
  lineWeight,
  SAMPLE_LABEL_DATA,
  isDefaultDesign,
  isValidLabelSize,
  fitsLabel,
  DEFAULT_IMAGE_WIDTH_MM,
  imageFits,
  labelImageFields,
  labelImageOf,
  maxImageWidthMm,
  usesJobTypes,
} from '../../functions/label_functions';
import type { LabelImageSource } from '../../functions/label_functions';
import { useLabelImageChoices } from '../../hooks/labelImageHooks';
import { JOB_TYPE_OPTIONS } from '../../functions/client_functions';
import { numberToText, toPositiveNumber } from '../../functions/shared_functions';
import { labelHooks } from '../../hooks/labelHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// One label design: name (your own designs), size and lines, with a live preview using example data
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const designQuery = labelHooks.useOne(id);
  const { data: all = [] } = labelHooks.useList();
  const backButton = <IconButton icon={ArrowLeft} label="Back to labels" onClick={() => navigate('/labels')} />;

  if (designQuery.isLoading) {
    return (
      <BasePage title="Label" icon={Tag} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (designQuery.error || !designQuery.data) {
    return (
      <BasePage title="Label" icon={Tag} actions={backButton}>
        <ErrorState message={designQuery.error?.message ?? 'Label design not found.'} onRetry={() => designQuery.refetch()} />
      </BasePage>
    );
  }
  // Keyed so the editor starts again from the saved design after a save or reset
  return (
    <DesignEditor
      key={`${designQuery.data.id}-${designQuery.data.timestamp?.updatedAt ?? 'default'}`}
      design={designQuery.data}
      isDefault={isDefaultDesign(designQuery.data, all)}
      all={all}
      backButton={backButton}
    />
  );
}

function DesignEditor({ design, isDefault, all, backButton }: { design: LabelDesign; isDefault: boolean; all: LabelDesign[]; backButton: ReactNode }) {
  const navigate = useNavigate();
  const saveDesign = labelHooks.useSave();
  const resetDesign = labelHooks.useReset();
  const removeDesign = labelHooks.useRemove();
  const createDesign = labelHooks.useCreate();
  const setDefault = labelHooks.useSetDefault();
  const [name, setName] = useState(design.name);
  const [description, setDescription] = useState(design.description ?? '');
  const [jobTypes, setJobTypes] = useState<JobType[]>(design.jobTypes ?? []);
  const [width, setWidth] = useState(numberToText(design.widthMm));
  const [height, setHeight] = useState(numberToText(design.heightMm));
  const [lines, setLines] = useState<LabelLine[]>(design.lines);
  // The image as "logo:<id>" / "qr:<id>", or '' for none
  const savedImage = labelImageOf(design);
  const [imageKey, setImageKey] = useState(savedImage ? `${savedImage.source}:${savedImage.id}` : '');
  const [imageWidth, setImageWidth] = useState(numberToText(savedImage?.widthMm ?? DEFAULT_IMAGE_WIDTH_MM));
  const { choices: imageChoices, isLoading: imagesLoading } = useLabelImageChoices();
  const [error, setError] = useState<string>();
  // Printing a test label: a thin edge outline and a turned page help the first tries on the printer
  const [printOutline, setPrintOutline] = useState(false);
  const [printTurned, setPrintTurned] = useState(false);
  const printLabel = useLabelPrint();

  const kind = LABEL_KIND_OPTIONS.find((option) => option.value === design.kind);
  const fieldOptions = LABEL_FIELD_OPTIONS.filter((option) => FIELDS_FOR_KIND[design.kind].includes(option.value));
  const widthMm = toPositiveNumber(width);
  const heightMm = toPositiveNumber(height);
  const previewSize = { widthMm: isValidLabelSize(widthMm) ? (widthMm as number) : design.widthMm, heightMm: isValidLabelSize(heightMm) ? (heightMm as number) : design.heightMm };
  const tooTall = !fitsLabel(lines, previewSize.heightMm);
  const imageOptions = imageChoices.map((choice) => ({ value: `${choice.source}:${choice.id}`, label: `${choice.source === 'logo' ? 'Logo' : 'QR code'}: ${choice.name}` }));
  const [imageSource, imageId] = imageKey.split(':') as [LabelImageSource | '', string | undefined];
  const chosenImage = imageChoices.find((choice) => choice.source === imageSource && choice.id === imageId);
  const imageWidthMm = imageKey ? toPositiveNumber(imageWidth) : null;
  const imageFields = labelImageFields(imageSource && imageId && imageWidthMm ? { source: imageSource, id: imageId, widthMm: imageWidthMm } : null);
  const imageTooTall = Boolean(chosenImage && imageWidthMm && !imageFits(imageWidthMm, chosenImage.aspect, previewSize.heightMm));
  const shownDesign = { ...previewSize, lines, ...imageFields };

  // Package and stained designs: the job types this design is the default for. A job type another design has moves here on save.
  const toggleJobType = (jobType: JobType) =>
    setJobTypes(jobTypes.includes(jobType) ? jobTypes.filter((type) => type !== jobType) : [...jobTypes, jobType]);
  const jobTypeOwner = (jobType: JobType) => all.find((other) => other.id !== design.id && other.kind === design.kind && other.jobTypes?.includes(jobType));
  const jobTypeName = (jobType: JobType) => JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label ?? jobType;

  const update = (index: number, changes: Partial<LabelLine>) => setLines(lines.map((line, i) => (i === index ? { ...line, ...changes } : line)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...lines];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setLines(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!design.builtIn && !name.trim()) return setError('Give the label a name.');
    if (!isValidLabelSize(widthMm) || !isValidLabelSize(heightMm)) return setError('The label size must be between 20 and 200 mm each way.');
    if (lines.every(isSpace)) return setError('Add at least one line of text.');
    if (lines.some((line) => line.field === 'text' && !line.text?.trim())) return setError('Type the wording for each fixed text line.');
    if (imageKey && !imageWidthMm) return setError('Type the image width in mm, or choose None.');
    if (imageTooTall) return setError('The image is too tall for the label. Make it narrower.');
    setError(undefined);
    try {
      await saveDesign.mutateAsync({
        id: design.id,
        changes: { name: design.builtIn ? undefined : name, description, ...(usesJobTypes(design.kind) ? { jobTypes } : {}), widthMm: widthMm as number, heightMm: heightMm as number, lines, ...imageFields },
      });
    } catch {
      return; // The error message is shown automatically
    }
    // Job types taken from other designs, e.g. "🚤 Motor Yacht moved from Simple"
    const moved =
      usesJobTypes(design.kind)
        ? jobTypes.flatMap((jobType) => {
            const owner = jobTypeOwner(jobType);
            return owner ? [`${jobTypeName(jobType)} moved from ${owner.name}`] : [];
          })
        : [];
    toast.success([`${design.builtIn ? design.name : name.trim()} saved`, ...moved].join('. '));
    navigate('/labels');
  };

  const handleReset = async () => {
    const original = DEFAULT_LABEL_DESIGNS[design.kind];
    const confirmed = await confirmDialog({
      title: `Reset the ${design.name.toLowerCase()} to the built-in design?`,
      message: `Back to ${original.widthMm} × ${original.heightMm} mm and the standard lines.`,
      confirmLabel: 'Reset',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await resetDesign.mutateAsync(design.id);
    } catch {
      return;
    }
    toast.success('Back to the built-in design');
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({ title: `Delete ${design.name}?`, message: 'This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeDesign.mutateAsync(design.id);
    } catch {
      return; // e.g. it's the default; the message is shown automatically
    }
    toast.success(`${design.name} deleted`);
    navigate('/labels');
  };

  // Clone the design as it's saved (not unsaved changes on screen)
  const handleClone = async () => {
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

  const handleMakeDefault = async () => {
    try {
      await setDefault.mutateAsync(design.id);
    } catch {
      return;
    }
    toast.success(`${design.name} is now the default ${kind?.label.toLowerCase()}`);
  };

  return (
    <BasePage
      title={design.builtIn ? design.name : name.trim() || design.name}
      icon={Tag}
      actions={
        <>
          <IconButton icon={Copy} label="Clone this design" onClick={handleClone} disabled={createDesign.isPending} />
          {design.builtIn
            ? design.timestamp && <IconButton icon={RotateCcw} label="Reset to the built-in design" onClick={handleReset} disabled={resetDesign.isPending} />
            : <IconButton icon={Trash2} label="Delete this design" onClick={handleDelete} disabled={removeDesign.isPending} />}
          {backButton}
        </>
      }
    >
      {/* Live preview with example data */}
      <Panel>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <Badge>{kind?.label}</Badge>
          {design.builtIn && <Badge tone="muted">Built-in</Badge>}
          {isDefault ? (
            <Badge tone="success">Default</Badge>
          ) : (
            <Button variant="secondary" icon={Star} onClick={handleMakeDefault} loading={setDefault.isPending}>
              Make default
            </Button>
          )}
        </div>
        <p className="pb-2 text-xs text-accent-200">{kind?.description}. Preview with example data:</p>
        <div className="overflow-x-auto">
          <LabelPreview design={shownDesign} data={SAMPLE_LABEL_DATA} />
        </div>
        {tooTall && <p className="pt-2 text-xs text-warning-300">The lines may not all fit: make the label taller, the text smaller, or remove a line.</p>}
        {imageTooTall && <p className="pt-2 text-xs text-warning-300">The image is too tall for the label: make it narrower.</p>}
        {imageKey && !imagesLoading && !chosenImage && <p className="pt-2 text-xs text-warning-300">The chosen image has been deleted: choose another, or None.</p>}

        {/* Print the label as shown (unsaved changes too), with the example data */}
        <div className="mt-3 space-y-2 border-t border-accent-500/30 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={Printer} onClick={() => printLabel(labelPageSize(previewSize, printTurned))}>
              Print test label
            </Button>
            <CheckChip checked={printOutline} onChange={() => setPrintOutline(!printOutline)}>
              Edge outline
            </CheckChip>
            <CheckChip checked={printTurned} onChange={() => setPrintTurned(!printTurned)}>
              Turned ({previewSize.heightMm} × {previewSize.widthMm} mm page)
            </CheckChip>
          </div>
          <p className="text-xs text-muted-300">
            Prints this design as shown, with the example data. In the print dialog choose the Brother QL-810W (or Save as PDF to
            check the size). Edge outline adds a thin line just inside the edge, to see if the label comes out shifted or cut
            off. If it prints sideways or shrunk, try Turned.
          </p>
        </div>
        <LabelPrintSheet labels={[{ design: shownDesign, data: SAMPLE_LABEL_DATA, copies: 1 }]} options={{ outline: printOutline, turned: printTurned }} />
      </Panel>

      <Section title="Design">
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          {!design.builtIn && (
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          )}
          <Field label="Description" hint="Notes for the team, e.g. which jobs use this design.">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          {usesJobTypes(design.kind) && (
            <Field
              label="Use for job types"
              hint="Batches of these Client Jobs print with this design unless the batch picks another. Each job type has one design: picking one that another design has moves it here."
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {JOB_TYPE_OPTIONS.map((option) => {
                  const owner = jobTypeOwner(option.value);
                  const checked = jobTypes.includes(option.value);
                  return (
                    <CheckChip key={option.value} checked={checked} onChange={() => toggleJobType(option.value)}>
                      {option.label}
                      {owner && <span className="block truncate text-xs text-muted-300">{checked ? `moves from ${owner.name}` : owner.name}</span>}
                    </CheckChip>
                  );
                })}
              </div>
            </Field>
          )}
          <FieldRow>
            <Field label="Width (mm)" required>
              <Input inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} />
            </Field>
            <Field label="Height (mm)" required>
              <Input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
            </Field>
          </FieldRow>
          {/* A logo or QR code on the left, the lines centred beside it */}
          <FieldRow>
            <Field
              label="Image on the left"
              hint={imageOptions.length === 0 && !imagesLoading ? 'Add logos and QR codes in Setup → Logos and Setup → QR Codes.' : undefined}
            >
              <Select
                options={imageOptions}
                placeholder="None"
                value={imageKey}
                onChange={(e) => setImageKey(e.target.value)}
              />
            </Field>
            {imageKey && (
              <Field label="Image width (mm)" required hint={chosenImage ? `At most ${maxImageWidthMm(chosenImage.aspect, previewSize.heightMm)} mm on this label` : undefined}>
                <Input inputMode="decimal" value={imageWidth} onChange={(e) => setImageWidth(e.target.value)} />
              </Field>
            )}
          </FieldRow>

          <div className="space-y-2">
            <p className="text-xs font-medium text-accent-400">Lines, top to bottom</p>
            {lines.map((line, index) => {
              const moveButtons = (
                <>
                  <IconButton icon={ArrowUp} label="Move up" onClick={() => move(index, -1)} disabled={index === 0} />
                  <IconButton icon={ArrowDown} label="Move down" onClick={() => move(index, 1)} disabled={index === lines.length - 1} />
                  <IconButton icon={Trash2} label={isSpace(line) ? 'Remove space' : 'Remove line'} onClick={() => setLines(lines.filter((_, i) => i !== index))} />
                </>
              );
              // A space block: just its height
              if (isSpace(line)) {
                return (
                  <div key={index} className="flex items-center gap-1 rounded-lg border border-dashed border-accent-500/40 p-2">
                    <span className="flex w-16 shrink-0 items-center gap-1 text-xs font-medium text-accent-300">
                      <MoveVertical className="h-3 w-3" aria-hidden="true" /> Space
                    </span>
                    <Select className="min-w-0 flex-1" options={SPACE_SIZE_OPTIONS} value={line.size} onChange={(e) => update(index, { size: e.target.value as LabelTextSize })} aria-label="Space height" />
                    {moveButtons}
                  </div>
                );
              }
              return (
                <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
                  <div className="flex items-center gap-1">
                    <Select
                      className="min-w-0 flex-1"
                      options={fieldOptions}
                      value={line.field}
                      onChange={(e) => update(index, { field: e.target.value as LabelField })}
                      aria-label={`Line ${index + 1} shows`}
                    />
                    {moveButtons}
                  </div>
                  {line.field === 'text' && (
                    <Input placeholder="Wording, e.g. STAIN CANNOT BE REMOVED" value={line.text ?? ''} onChange={(e) => update(index, { text: e.target.value })} aria-label="Wording" />
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Select options={LABEL_TEXT_SIZE_OPTIONS} value={line.size} onChange={(e) => update(index, { size: e.target.value as LabelTextSize })} aria-label="Text size" />
                    <Select
                      options={LABEL_WEIGHT_OPTIONS}
                      value={lineWeight(line)}
                      onChange={(e) => update(index, { weight: e.target.value as LabelWeight, bold: undefined })}
                      aria-label="Weight"
                    />
                    <Select options={LABEL_COLOUR_OPTIONS} value={lineColour(line)} onChange={(e) => update(index, { colour: e.target.value as LabelColour })} aria-label="Colour" />
                    <CheckChip checked={Boolean(line.italic)} onChange={() => update(index, { italic: !line.italic })}>
                      <span className="italic">Italic</span>
                    </CheckChip>
                  </div>
                </div>
              );
            })}
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                icon={Plus}
                onClick={() => setLines([...lines, { field: fieldOptions[0].value, size: 'medium', weight: 'regular', colour: 'black', italic: false }])}
              >
                Add line
              </Button>
              <Button variant="secondary" icon={MoveVertical} onClick={() => setLines([...lines, { field: 'space', size: 'small' }])}>
                Add space
              </Button>
            </div>
          </div>

          {error && <p className="text-xs text-danger-300">{error}</p>}
          <FormActions onCancel={() => navigate('/labels')} submitting={saveDesign.isPending} submitLabel="Save design" />
        </form>
      </Section>
    </BasePage>
  );
}
