import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, X } from 'lucide-react';
import { Input, Select } from '../../components/ui/Form';
import { IconButton } from '../../components/ui/IconButton';
import { Spinner } from '../../components/ui/States';
import { messageHooks } from '../../hooks/messageHooks';
import { LINK_SECTIONS, linkSection } from '../../functions/message_functions';
import { matchesSearch } from '../../lib/search';
import type { RecordLink } from '../../types/message_interface';

// A link to a record: its kind's icon and label. Opens the record, or with onRemove shows an × (in the composer).
export function LinkChip({ link, onRemove }: { link: RecordLink; onRemove?: () => void }) {
  const section = linkSection(link.collection);
  const Icon = section?.icon ?? Link2;
  const chipClass = 'inline-flex max-w-full items-center gap-1.5 rounded-md border border-accent-500/70 bg-brand-900/60 px-2 py-1 text-xs font-medium text-accent-100';
  const content = (
    <>
      <Icon className="h-3.5 w-3.5 shrink-0 text-accent-300" />
      <span className="truncate">{link.label}</span>
    </>
  );
  if (onRemove) {
    return (
      <span className={chipClass}>
        {content}
        <button type="button" onClick={onRemove} aria-label={`Remove ${link.label}`} className="text-accent-300 hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
    );
  }
  return (
    <Link to={`/${link.collection}/${link.id}`} title={section ? `Open ${section.name.toLowerCase()} ${link.label}` : link.label} className={`${chipClass} hover:border-accent-300 hover:text-white`}>
      {content}
    </Link>
  );
}

const SHOW = 30; // Results shown at once; searching narrows them

// Pick a record to link: its kind, then search
export function LinkPicker({ onPick, onClose }: { onPick: (link: RecordLink) => void; onClose: () => void }) {
  const [collection, setCollection] = useState(LINK_SECTIONS[0].collection);
  const [search, setSearch] = useState('');
  const { data: options, isLoading, error } = messageHooks.useLinkOptions(collection);
  const matching = (options ?? []).filter((option) => matchesSearch(search, option.label));

  return (
    <div className="space-y-2 rounded-lg border border-accent-500 bg-brand-900/90 p-2">
      <div className="flex items-center gap-2">
        <Select
          compact
          className="w-40 shrink-0"
          aria-label="Kind of record"
          value={collection}
          onChange={(e) => {
            setCollection(e.target.value);
            setSearch('');
          }}
          options={LINK_SECTIONS.map((section) => ({ value: section.collection, label: section.plural }))}
        />
        <Input compact placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
        <IconButton icon={X} label="Close" onClick={onClose} />
      </div>
      <div className="no-scrollbar flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
        {isLoading ? (
          <Spinner className="h-5 w-5" />
        ) : error ? (
          <p className="text-xs text-danger-300">{error.message}</p>
        ) : matching.length === 0 ? (
          <p className="text-xs text-muted-300">Nothing found</p>
        ) : (
          <>
            {matching.slice(0, SHOW).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onPick(option)}
                className="max-w-full truncate rounded-md border border-accent-500/60 bg-brand-800/70 px-2 py-1 text-xs text-accent-100 hover:border-accent-300 hover:text-white"
              >
                {option.label}
              </button>
            ))}
            {matching.length > SHOW && <p className="w-full text-xs text-muted-300">and {matching.length - SHOW} more: search to narrow them down</p>}
          </>
        )}
      </div>
    </div>
  );
}
