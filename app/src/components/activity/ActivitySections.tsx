import { useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Section } from '../ui/Card';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { EmptyState, ErrorState, LoadingState } from '../ui/States';
import { ActivityList } from './ActivityList';
import { useDayActivity, useUserActivity } from '../../hooks/activityHooks';
import { dayHeading, recentDays } from '../../functions/activity_functions';
import { localDay } from '../../services/activity_service';

const PAGE_DAYS = 7;

// On a user's page: what they did, the last week first, "Show earlier" for more
export function UserActivitySection({ uid, isMe }: { uid: string; isMe: boolean }) {
  const [days, setDays] = useState(PAGE_DAYS);
  const query = useUserActivity(uid, days);

  return (
    <Section
      title="Activity"
      actions={<IconButton icon={RefreshCw} label="Refresh" onClick={() => query.refetch()} disabled={query.isFetching} />}
    >
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : (
        <>
          {query.data?.length ? (
            <ActivityList events={query.data} />
          ) : (
            <EmptyState
              icon={Activity}
              title={`Nothing in the last ${days} days`}
              message={isMe ? 'What you add, change and delete shows here.' : undefined}
            />
          )}
          {days < 365 && (
            <Button variant="secondary" onClick={() => setDays(days + PAGE_DAYS)} loading={query.isFetching}>
              Show the {PAGE_DAYS} days before
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

// Settings → Users: everyone's activity, one day at a time
export function DayActivitySection() {
  const today = localDay();
  const [day, setDay] = useState(today);
  const query = useDayActivity(day);

  const move = (by: number) => {
    const date = new Date(`${day}T12:00:00`);
    date.setDate(date.getDate() + by);
    setDay(localDay(date));
  };

  return (
    <Section
      title="User activity"
      actions={
        <>
          <IconButton icon={ChevronLeft} label="Day before" onClick={() => move(-1)} />
          <input
            type="date"
            value={day}
            max={today}
            min={recentDays(1, 365)[0]}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            aria-label="Day"
            className="rounded border border-accent-500 bg-brand-800/70 px-2 py-1 text-xs text-accent-50"
          />
          <IconButton icon={ChevronRight} label="Day after" onClick={() => move(1)} disabled={day >= today} />
          <IconButton icon={RefreshCw} label="Refresh" onClick={() => query.refetch()} disabled={query.isFetching} />
        </>
      }
    >
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data?.length ? (
        <ActivityList events={query.data} showPerson />
      ) : (
        <EmptyState icon={Activity} title={`No activity ${dayHeading(day) === 'Today' ? 'today' : `on ${dayHeading(day)}`}`} />
      )}
    </Section>
  );
}
