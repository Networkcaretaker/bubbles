import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, RotateCcw, Tag, Trash2 } from 'lucide-react';
import type { LabelDesign, LabelField, LabelKind, LabelLine, LabelTextSize } from '../../types/label_interface';
import { Page as BasePage } from '../../components/ui/Page';
import { Panel, Section } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/IconButton';
import { Button } from '../../components/ui/Button';
import { CheckChip, Field, FieldRow, FormActions, Input, Select } from '../../components/ui/Form';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { LabelPreview } from '../../components/labels/LabelPreview';
import {
  DEFAULT_LABEL_DESIGNS,
  FIELDS_FOR_KIND,
  LABEL_FIELD_OPTIONS,
  LABEL_KIND_OPTIONS,
  LABEL_TEXT_SIZE_OPTIONS,
  SAMPLE_LABEL_DATA,
  isValidLabelSize,
  labelKindLabel,
  linesHeightMm,
} from '../../functions/label_functions';
import { numberToText, toPositiveNumber } from '../../functions/shared_functions';
import { labelHooks } from '../../hooks/labelHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// One kind of label: its size and lines, with a live preview using example data
export default function Page() {
  const { kind } = useParams<{ kind: string }>();
  const navigate = useNavigate();
  const known = LABEL_KIND_OPTIONS.some((option) => option.value === kind);
  const designQuery = labelHooks.useOne(known ? (kind as LabelKind) : undefined);
  const backButton = <IconButton icon={ArrowLeft} label="Back to labels" onClick={() => navigate('/labels')} />;

  if (!known) {
    return (
      <BasePage title="Label" icon={Tag} actions={backButton}>
        <ErrorState message="There’s no such kind of label." />
      </BasePage>
    );
  }
  if (designQuery.isLoading) {
    return (
      <BasePage title={labelKindLabel(kind as LabelKind)} icon={Tag} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (designQuery.error || !designQuery.data) {
    return (
      <BasePage title={labelKindLabel(kind as LabelKind)} icon={Tag} actions={backButton}>
        <ErrorState message={designQuery.error?.message ?? 'Label design not found.'} onRetry={() => designQuery.refetch()} />
      </BasePage>
    );
  }
  // Keyed so the editor starts again from the saved design after a save or reset
  return <DesignEditor key={designQuery.data.timestamp?.updatedAt ?? 'default'} design={designQuery.data} backButton={backButton} />;
}

function DesignEditor({ design, backButton }: { design: LabelDesign; backButton: ReactNode }) {
  const navigate = useNavigate();
  const saveDesign = labelHooks.useSave();
  const resetDesign = labelHooks.useReset();
  const [width, setWidth] = useState(numberToText(design.widthMm));
  const [height, setHeight] = useState(numberToText(design.heightMm));
  const [lines, setLines] = useState<LabelLine[]>(design.lines);
  const [error, setError] = useState<string>();

  const kind = LABEL_KIND_OPTIONS.find((option) => option.value === design.kind);
  const fieldOptions = LABEL_FIELD_OPTIONS.filter((option) => FIELDS_FOR_KIND[design.kind].includes(option.value));
  const widthMm = toPositiveNumber(width);
  const heightMm = toPositiveNumber(height);
  const previewSize = { widthMm: isValidLabelSize(widthMm) ? (widthMm as number) : design.widthMm, heightMm: isValidLabelSize(heightMm) ? (heightMm as number) : design.heightMm };
  const tooTall = linesHeightMm(lines) + 6 > previewSize.heightMm; // 3 mm margin top and bottom

  const update = (index: number, changes: Partial<LabelLine>) => setLines(lines.map((line, i) => (i === index ? { ...line, ...changes } : line)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...lines];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setLines(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidLabelSize(widthMm) || !isValidLabelSize(heightMm)) return setError('The label size must be between 20 and 200 mm each way.');
    if (lines.length === 0) return setError('Add at least one line.');
    if (lines.some((line) => line.field === 'text' && !line.text?.trim())) return setError('Type the wording for each fixed text line.');
    setError(undefined);
    try {
      await saveDesign.mutateAsync({ kind: design.kind, changes: { widthMm: widthMm as number, heightMm: heightMm as number, lines } });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${kind?.label ?? 'Label'} saved`);
    navigate('/labels');
  };

  const handleReset = async () => {
    const confirmed = await confirmDialog({
      title: `Reset the ${kind?.label.toLowerCase()} to the default?`,
      message: `Back to ${DEFAULT_LABEL_DESIGNS[design.kind].widthMm} × ${DEFAULT_LABEL_DESIGNS[design.kind].heightMm} mm and the standard lines.`,
      confirmLabel: 'Reset',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await resetDesign.mutateAsync(design.kind);
    } catch {
      return;
    }
    toast.success('Back to the default design');
  };

  return (
    <BasePage
      title={kind?.label ?? 'Label'}
      icon={Tag}
      actions={
        <>
          {design.timestamp && <IconButton icon={RotateCcw} label="Reset to the default design" onClick={handleReset} disabled={resetDesign.isPending} />}
          {backButton}
        </>
      }
    >
      {/* Live preview with example data */}
      <Panel>
        <p className="pb-2 text-xs text-accent-200">{kind?.description}. Preview with example data:</p>
        <div className="overflow-x-auto">
          <LabelPreview design={{ ...previewSize, lines }} data={SAMPLE_LABEL_DATA} />
        </div>
        {tooTall && <p className="pt-2 text-xs text-warning-300">The lines may not all fit: make the label taller, the text smaller, or remove a line.</p>}
      </Panel>

      <Section title="Design">
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <FieldRow>
            <Field label="Width (mm)" required>
              <Input inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} />
            </Field>
            <Field label="Height (mm)" required>
              <Input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
            </Field>
          </FieldRow>

          <div className="space-y-2">
            <p className="text-xs font-medium text-accent-400">Lines, top to bottom</p>
            {lines.map((line, index) => (
              <div key={index} className="space-y-2 rounded-lg border border-accent-500/30 bg-brand-900/30 p-2">
                <div className="flex items-center gap-1">
                  <Select
                    className="min-w-0 flex-1"
                    options={fieldOptions}
                    value={line.field}
                    onChange={(e) => update(index, { field: e.target.value as LabelField })}
                    aria-label={`Line ${index + 1} shows`}
                  />
                  <IconButton icon={ArrowUp} label="Move up" onClick={() => move(index, -1)} disabled={index === 0} />
                  <IconButton icon={ArrowDown} label="Move down" onClick={() => move(index, 1)} disabled={index === lines.length - 1} />
                  <IconButton icon={Trash2} label="Remove line" onClick={() => setLines(lines.filter((_, i) => i !== index))} />
                </div>
                {line.field === 'text' && (
                  <Input placeholder="Wording, e.g. STAIN CANNOT BE REMOVED" value={line.text ?? ''} onChange={(e) => update(index, { text: e.target.value })} aria-label="Wording" />
                )}
                <div className="flex items-center gap-2">
                  <Select
                    className="min-w-0 flex-1"
                    options={LABEL_TEXT_SIZE_OPTIONS}
                    value={line.size}
                    onChange={(e) => update(index, { size: e.target.value as LabelTextSize })}
                    aria-label="Text size"
                  />
                  <div className="flex-1">
                    <CheckChip checked={line.bold} onChange={() => update(index, { bold: !line.bold })}>
                      Bold
                    </CheckChip>
                  </div>
                </div>
              </div>
            ))}
            <Button variant="secondary" icon={Plus} onClick={() => setLines([...lines, { field: fieldOptions[0].value, size: 'medium', bold: false }])}>
              Add line
            </Button>
          </div>

          {error && <p className="text-xs text-danger-300">{error}</p>}
          <FormActions onCancel={() => navigate('/labels')} submitting={saveDesign.isPending} submitLabel="Save design" />
        </form>
      </Section>
    </BasePage>
  );
}
