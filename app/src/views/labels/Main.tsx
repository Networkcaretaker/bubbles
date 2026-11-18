import { Link } from 'react-router-dom';
import { Pencil, Tag } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Section } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { LabelPreview } from '../../components/labels/LabelPreview';
import { LABEL_KIND_OPTIONS, SAMPLE_LABEL_DATA } from '../../functions/label_functions';
import { labelHooks } from '../../hooks/labelHooks';

// Setup → Labels: the three kinds of label, each with its design and a preview. Printing comes later.
export default function Main() {
  const designs = labelHooks.useList();

  return (
    <Page title="Labels" icon={Tag}>
      {designs.isLoading && <LoadingState />}
      {designs.error && <ErrorState message={designs.error.message} onRetry={() => designs.refetch()} />}
      {(designs.data ?? []).map((design) => {
        const kind = LABEL_KIND_OPTIONS.find((option) => option.value === design.kind);
        return (
          <Section
            key={design.kind}
            title={kind?.label ?? design.kind}
            actions={
              <Link to={`/labels/${design.kind}`} aria-label={`Edit ${kind?.label}`} className="rounded p-1 text-accent-300 hover:text-white">
                <Pencil className="h-4 w-4" />
              </Link>
            }
          >
            <p className="text-muted-300">{kind?.description}</p>
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <span>
                {design.widthMm} × {design.heightMm} mm · {design.lines.length} {design.lines.length === 1 ? 'line' : 'lines'}
              </span>
              {!design.timestamp && <Badge tone="muted">Default</Badge>}
            </p>
            <div className="overflow-x-auto pt-1">
              <Link to={`/labels/${design.kind}`} className="inline-block">
                <LabelPreview design={design} data={SAMPLE_LABEL_DATA} pxPerMm={3} />
              </Link>
            </div>
          </Section>
        );
      })}
    </Page>
  );
}
