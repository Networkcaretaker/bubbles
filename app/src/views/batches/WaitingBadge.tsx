import { Hourglass } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';

// "⏳ Waiting" for a batch whose items are away in sub-batches (e.g. stain treatment). `text` gives the full wording.
export function WaitingBadge({ text, short = false }: { text: string; short?: boolean }) {
  if (!text) return null;
  return (
    <Badge tone="warning">
      <span className="flex items-center gap-1" title={text}>
        <Hourglass className="h-3 w-3" aria-hidden="true" /> {short ? 'Waiting' : text}
      </span>
    </Badge>
  );
}
