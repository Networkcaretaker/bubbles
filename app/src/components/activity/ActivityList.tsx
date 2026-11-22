import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import {
  ArrowRightLeft,
  CirclePlus,
  LogIn,
  Pencil,
  Sparkle,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ActivityAction } from '../../types/activity_interface';
import type { PersonEvent } from '../../functions/activity_functions';
import { activityLink, activitySuffix, activityTime, activityVerb, dayHeading } from '../../functions/activity_functions';

const ICONS: Record<ActivityAction, LucideIcon> = {
  create: CirclePlus,
  update: Pencil,
  delete: Trash2,
  status: ArrowRightLeft,
  other: Sparkle,
  session: LogIn,
};

interface ActivityListProps {
  events: PersonEvent[]; // Newest first (flattenDays)
  showPerson?: boolean; // When the list mixes people
  pageSize?: number; // Shown at first, and how many more each "Show more" adds
}

// Events grouped by day: time, icon, "Changed work order WO-0046 (due date)", the record linked when it has a page.
// Long lists show the newest `pageSize` first, with "Show more" (the events are already loaded, so it costs no reads).
// Give it a `key` that changes with the filters so it starts again from the top.
export function ActivityList({ events, showPerson = false, pageSize = 60 }: ActivityListProps) {
  const [shown, setShown] = useState(pageSize);
  const hidden = events.length - shown;
  const days: { day: string; events: PersonEvent[] }[] = [];
  for (const event of events.slice(0, shown)) {
    const last = days[days.length - 1];
    if (last?.day === event.day) last.events.push(event);
    else days.push({ day: event.day, events: [event] });
  }

  return (
    <div className="space-y-3">
      {days.map(({ day, events: dayEvents }) => (
        <div key={day} className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent-300/70">{dayHeading(day)}</p>
          <ul className="space-y-1">
            {dayEvents.map((event, index) => {
              const Icon = ICONS[event.action] ?? Sparkle;
              const link = activityLink(event);
              const suffix = activitySuffix(event);
              return (
                <li key={`${event.at}-${index}`} className="flex items-start gap-2 text-xs text-accent-50">
                  <span className="w-10 shrink-0 pt-px tabular-nums text-muted-300">{activityTime(event.at)}</span>
                  <Icon className="mt-0.5 h-3 w-3 shrink-0 text-accent-400" />
                  <span className="min-w-0 break-words">
                    {showPerson && (
                      <>
                        <Link to={`/users/${event.uid}`} className="font-bold hover:text-accent-300">
                          {event.name}
                        </Link>{' '}
                      </>
                    )}
                    {showPerson ? activityVerb(event).replace(/^./, (c) => c.toLowerCase()) : activityVerb(event)}
                    {event.label && (
                      <>
                        {' '}
                        {link ? (
                          <Link to={link} className="font-bold hover:text-accent-300">
                            {event.label}
                          </Link>
                        ) : (
                          <span className="font-bold">{event.label}</span>
                        )}
                      </>
                    )}
                    {suffix && <span className="text-accent-200"> {suffix}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {hidden > 0 && (
        <Button variant="secondary" onClick={() => setShown(shown + pageSize)}>
          Show {Math.min(pageSize, hidden)} more ({hidden} not shown)
        </Button>
      )}
    </div>
  );
}
