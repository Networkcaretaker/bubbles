import { useNavigate } from 'react-router-dom';
import { CalendarClock, Clock, Coffee, LogIn, LogOut, Play, RotateCcw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Avatar, Badge } from '../../components/ui/Badge';
import type { BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import type { ButtonVariant } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { workdayHooks } from '../../hooks/workdayHooks';
import { staffHooks } from '../../hooks/staffHooks';
import { useNow } from '../../hooks/useNow';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { breakMinutes, clockStatus, clockTime, formatMinutes, workedMinutes } from '../../functions/workday_functions';
import { formatDay } from '../../functions/shared_functions';
import type { NamedStaff } from '../../types/staff_interface';
import type { ClockStatus, Workday } from '../../types/workday_interface';

const STATUS: Record<ClockStatus, { label: string; tone: BadgeTone }> = {
  off: { label: 'Not started', tone: 'muted' },
  working: { label: 'Working', tone: 'success' },
  break: { label: 'On a break', tone: 'warning' },
  finished: { label: 'Finished', tone: 'brand' },
};

// Staff → Timeclock: every active staff member's day today, with Start / Break / Back / Stop. Works on your own phone or on the
// laundry computer (which stays signed in; each person taps the buttons by their own name). You're listed first
// (the staff member linked to your login).
export default function Timeclock() {
  const navigate = useNavigate();
  const uid = useAuthStore((state) => state.user?.uid);
  const now = useNow(30_000);
  const { today, data: days, isLoading, error, refetch } = workdayHooks.useTimeclock();
  const { data: allStaff, isLoading: usersLoading } = staffHooks.useNamed();

  const staff = (allStaff ?? [])
    .filter((member) => member.status !== 'left')
    .sort((a, b) => Number(b.userId === uid) - Number(a.userId === uid) || a.name.localeCompare(b.name));

  // Today's day, or yesterday's if it's still going (a shift past midnight)
  const dayFor = (user: NamedStaff): Workday | undefined => {
    const mine = (days ?? []).filter((day) => day.staffId === user.id);
    const todays = mine.find((day) => day.day === today);
    const running = mine.find((day) => day.day !== today && day.start && !day.end);
    return todays?.start ? todays : running ?? todays;
  };

  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <Page
      title="Timeclock"
      icon={Clock}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{formatDay(today)} · {time}</p>}
      actions={<IconButton icon={CalendarClock} label="Hours" onClick={() => navigate('/hours')} />}
    >
      {isLoading || usersLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !staff.length ? (
        <EmptyState icon={Clock} title="No staff yet" message="Active staff members (Staff → Staff) show here." />
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          {staff.map((user) => (
            <PersonRow key={user.id} user={user} workday={dayFor(user)} isMe={Boolean(uid) && user.userId === uid} now={now} />
          ))}
        </div>
      )}
    </Page>
  );
}

const CONFIRM_TITLES = { start: 'Start the day', break: 'Start a break', stop: 'Finish the day', resume: 'Carry on the day' } as const;

function PersonRow({ user, workday, isMe, now }: { user: NamedStaff; workday: Workday | undefined; isMe: boolean; now: Date }) {
  const clock = workdayHooks.useClock();
  const status = clockStatus(workday);
  const info = STATUS[status];
  const person = { id: user.id, name: user.name };
  const openBreak = workday?.breaks.find((entry) => !entry.end);

  const run = async (action: 'start' | 'break' | 'back' | 'stop' | 'resume', done: string) => {
    // On the laundry computer it's easy to tap the wrong name: check when it isn't you
    if (!isMe && action !== 'back') {
      const confirmed = await confirmDialog({ title: `${CONFIRM_TITLES[action]} for ${user.name}?`, message: 'This isn’t you. Only do this for someone else if they asked you to.', confirmLabel: 'Yes' });
      if (!confirmed) return;
    }
    try {
      await clock.mutateAsync({ person, action, day: workday?.day });
    } catch {
      return; // The error message is shown automatically
    }
    toast.success(`${user.name}: ${done}`);
  };

  const detail =
    status === 'working'
      ? `Since ${clockTime(workday?.start)} · ${formatMinutes(workedMinutes(workday!, now))} worked`
      : status === 'break'
        ? `Break since ${clockTime(openBreak?.start)} · ${formatMinutes(workedMinutes(workday!, now))} worked`
        : status === 'finished'
          ? `${clockTime(workday?.start)}–${clockTime(workday?.end)} · ${formatMinutes(workedMinutes(workday!, now))} worked${
              workday!.breaks.length ? ` · ${formatMinutes(breakMinutes(workday!, now))} breaks` : ''
            }`
          : 'Not clocked in today';

  const action = (icon: LucideIcon, label: string, onClick: () => void, variant: ButtonVariant = 'primary') => (
    <Button icon={icon} variant={variant} onClick={onClick} disabled={clock.isPending} className="flex-1 py-3 text-base">
      {label}
    </Button>
  );

  return (
    <div
      className={`space-y-3 rounded-xl border bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3 ${
        isMe ? 'border-accent-300' : 'border-accent-500'
      }`}
    >
      <div className="flex items-center gap-3">
        <Avatar name={user.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-medium text-white">
            {user.name}
            {isMe && <span className="text-sm font-normal text-accent-300"> (you)</span>}
          </p>
          <p className="truncate text-xs font-medium text-accent-300">{detail}</p>
        </div>
        <Badge tone={info.tone}>{info.label}</Badge>
      </div>
      <div className="flex gap-2">
        {status === 'off' && action(LogIn, 'Start', () => run('start', 'started'))}
        {status === 'working' && (
          <>
            {action(Coffee, 'Break', () => run('break', 'on a break'), 'secondary')}
            {action(LogOut, 'Stop', () => run('stop', 'finished for the day'))}
          </>
        )}
        {status === 'break' && (
          <>
            {action(Play, 'Back to work', () => run('back', 'back from the break'))}
            {action(LogOut, 'Stop', () => run('stop', 'finished for the day'), 'secondary')}
          </>
        )}
        {status === 'finished' && action(RotateCcw, 'Carry on', () => run('resume', 'carrying on'), 'secondary')}
      </div>
    </div>
  );
}
