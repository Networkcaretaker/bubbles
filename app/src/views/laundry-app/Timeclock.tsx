import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { AppPage } from '../../components/apps/Touch';
import { IconButton } from '../../components/ui/IconButton';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { staffHooks } from '../../hooks/staffHooks';
import { workdayHooks } from '../../hooks/workdayHooks';
import { useCurrentUser } from '../../hooks/userHooks';
import { useNow } from '../../hooks/useNow';
import { canEditDay, canManageHours, dayKey, monthLabel, monthRange, shiftMonth } from '../../functions/workday_functions';
import { formatDay } from '../../functions/shared_functions';
import { PersonRow } from '../timeclock/Main';
import { PersonMonth } from '../hours/Main';

// /laundry-app/{staffId}/timeclock (James, 2026-12-06; was Hours): the app's staff member clocks in and out and sees their own hours,
// one page instead of the admin's Timeclock and Hours. No one to pick: the app's staff member is "you". Uses the admin's
// timeclock row and month view, so both stay the same. Editing a day by hand follows the admin's rule (your own days, or
// any as a manager), checked against the login, not the app's staff member.
export default function LaundryTimeclock() {
  const { staffId } = useParams<{ staffId: string }>();
  const { data: member, isLoading: memberLoading, error: memberError, refetch: refetchMember } = staffHooks.useOneNamed(staffId);
  const { data: me } = useCurrentUser();
  const [month, setMonth] = useState(() => dayKey().slice(0, 7));
  const { from, to } = monthRange(month);
  const clock = workdayHooks.useStaffDay(staffId);
  const { data: days, isLoading: daysLoading, error: daysError, refetch: refetchDays } = workdayHooks.useDays(from, to);
  const now = useNow(30_000);

  const { workday } = clock;

  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const error = memberError ?? clock.error ?? daysError;

  return (
    <AppPage title="Timeclock" icon={Clock} back={`/laundry-app/${staffId}`} subtitle={<p className="truncate text-xs font-medium text-accent-300">{formatDay(clock.today)} · {time}</p>}>
      {memberLoading || clock.isLoading ? (
        <LoadingState />
      ) : error || !member ? (
        <ErrorState
          message={error?.message ?? 'Staff member not found.'}
          onRetry={() => {
            refetchMember();
            clock.refetch();
            refetchDays();
          }}
        />
      ) : (
        <>
          <PersonRow user={member} workday={workday} isMe now={now} />
          <div className="flex items-center justify-center gap-1">
            <IconButton icon={ChevronLeft} label="Month before" onClick={() => setMonth(shiftMonth(month, -1))} />
            <span className="w-32 text-center text-sm font-medium text-accent-100">{monthLabel(month)}</span>
            <IconButton icon={ChevronRight} label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} />
          </div>
          {daysLoading ? (
            <LoadingState />
          ) : (
            <PersonMonth
              key={month}
              person={member}
              month={month}
              days={(days ?? []).filter((day) => day.staffId === member.id)}
              now={now}
              canEdit={canEditDay(me, member)}
              manager={canManageHours(me)}
            />
          )}
        </>
      )}
    </AppPage>
  );
}
