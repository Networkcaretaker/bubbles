import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CalendarPlus, ChevronLeft, ChevronRight, Clock, History, Pencil } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Avatar, Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { Field, Input } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { workdayHooks } from '../../hooks/workdayHooks';
import { useCurrentUser } from '../../hooks/userHooks';
import { staffHooks } from '../../hooks/staffHooks';
import { byName, staffForUser } from '../../functions/staff_functions';
import { useNow } from '../../hooks/useNow';
import {
  breakMinutes,
  canEditDay,
  canManageHours,
  clockStatus,
  openShift,
  dayKey,
  formatMinutes,
  monthLabel,
  monthRange,
  shiftMonth,
  shiftTimes,
  weekStart,
  workedMinutes,
} from '../../functions/workday_functions';
import { formatDay } from '../../functions/shared_functions';
import type { NamedStaff } from '../../types/staff_interface';
import type { Workday } from '../../types/workday_interface';
import { DayEditor } from './DayEditor';

// Staff → Hours: hours worked, a month at a time. Managers and owners see every staff member's totals and pick one;
// everyone else sees their own (the staff member linked to their login). ?month=2026-12&person={staffId}
export default function Hours() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: me, isLoading: meLoading } = useCurrentUser();
  const { data: allStaff, isLoading: staffLoading } = staffHooks.useNamed();
  const month = /^\d{4}-\d{2}$/.test(params.get('month') ?? '') ? (params.get('month') as string) : dayKey().slice(0, 7);
  const manager = canManageHours(me);
  const myStaff = staffForUser(allStaff, me?.id);
  const personId = manager ? params.get('person') : myStaff?.id;
  const { from, to } = monthRange(month);
  const { data: days, isLoading, error, refetch } = workdayHooks.useDays(from, to);
  const now = useNow();

  const setParam = (key: string, value: string | null) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (value) updated.set(key, value);
      else updated.delete(key);
      return updated;
    });

  const staff = [...(allStaff ?? [])].sort((a, b) => Number(a.status === 'left') - Number(b.status === 'left') || byName(a, b));
  const person = staff.find((user) => user.id === personId);

  const monthSwitch = (
    <div className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label="Month before" onClick={() => setParam('month', shiftMonth(month, -1))} />
      <span className="w-32 text-center text-sm font-medium text-accent-100">{monthLabel(month)}</span>
      <IconButton icon={ChevronRight} label="Next month" onClick={() => setParam('month', shiftMonth(month, 1))} />
    </div>
  );

  return (
    <Page
      title={person && manager ? person.name : 'Hours'}
      icon={CalendarClock}
      actions={
        <>
          {person && manager && <IconButton icon={ArrowLeft} label="Everyone" onClick={() => setParam('person', null)} />}
          <IconButton icon={Clock} label="Timeclock" onClick={() => navigate('/timeclock')} />
        </>
      }
    >
      <div className="flex justify-center">{monthSwitch}</div>
      {meLoading || isLoading || staffLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : person ? (
        <PersonMonth person={person} month={month} days={(days ?? []).filter((day) => day.staffId === person.id)} now={now} canEdit={canEditDay(me, person)} manager={manager} />
      ) : manager ? (
        <Everyone staff={staff} days={days ?? []} now={now} onPick={(uid) => setParam('person', uid)} />
      ) : (
        <EmptyState icon={CalendarClock} title="You’re not on the staff list" message="Ask an owner or manager to add you in Staff → Staff." />
      )}
    </Page>
  );
}

const total = (days: Workday[], now: Date) => days.reduce((sum, day) => sum + workedMinutes(day, now), 0);

// Managers: each person's month at a glance
function Everyone({ staff, days, now, onPick }: { staff: NamedStaff[]; days: Workday[]; now: Date; onPick: (uid: string) => void }) {
  const thisWeek = weekStart(dayKey());
  return (
    <div className="space-y-2">
      {staff.map((user) => {
        const theirs = days.filter((day) => day.staffId === user.id && day.shifts.length);
        const week = theirs.filter((day) => weekStart(day.day) === thisWeek);
        const running = theirs.find((day) => openShift(day));
        return (
          <button
            key={user.id}
            type="button"
            onClick={() => onPick(user.id)}
            className="flex w-full items-center gap-3 rounded-xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3 text-left transition-colors hover:border-accent-300"
          >
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">{user.name}</p>
              <p className="truncate text-xs font-medium text-accent-300">
                {theirs.length} day{theirs.length === 1 ? '' : 's'}
                {week.length > 0 && ` · this week ${formatMinutes(total(week, now))}`}
              </p>
            </div>
            {user.status === 'left' && <Badge tone="muted">Left</Badge>}
            {running && <Badge tone={clockStatus(running) === 'break' ? 'warning' : 'success'}>{clockStatus(running) === 'break' ? 'On a break' : 'Working'}</Badge>}
            <span className="shrink-0 text-lg font-bold text-white">{formatMinutes(total(theirs, now))}</span>
          </button>
        );
      })}
    </div>
  );
}

// One person's month: days grouped by week (Monday first), with totals, and editing
export function PersonMonth({ person, month, days, now, canEdit, manager }: {
  person: NamedStaff;
  month: string;
  days: Workday[];
  now: Date;
  canEdit: boolean;
  manager: boolean;
}) {
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newDay, setNewDay] = useState(() => (dayKey().startsWith(month) ? dayKey() : `${month}-01`));

  const sorted = [...days].sort((a, b) => b.day.localeCompare(a.day));
  const weeks: { start: string; days: Workday[] }[] = [];
  for (const day of sorted) {
    const start = weekStart(day.day);
    const week = weeks.find((entry) => entry.start === start);
    if (week) week.days.push(day);
    else weeks.push({ start, days: [day] });
  }

  // Only days in the month showing, so a day already saved is always found and never typed over
  const openOrAdd = () => {
    if (!newDay.startsWith(month)) return;
    setOpenDay(newDay);
    setAdding(false);
  };
  const lastDay = monthRange(month).to < dayKey() ? monthRange(month).to : dayKey();

  // A day picked in "Add a day" that has nothing saved yet
  const unsaved = openDay && !days.some((day) => day.day === openDay) ? openDay : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 rounded-xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3">
        <Avatar name={person.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-white">{person.name}</p>
          <p className="text-xs font-medium text-accent-300">
            {monthLabel(month)} · {days.filter((day) => day.shifts.length).length} days
            {person.contractHours ? ` · contract ${person.contractHours}h a week` : ''}
          </p>
        </div>
        <span className="text-2xl font-bold text-white">{formatMinutes(total(days, now))}</span>
        {canEdit && <IconButton icon={CalendarPlus} label="Add a missed day" active={adding} onClick={() => setAdding(!adding)} />}
      </div>

      {adding && (
        <div className="flex items-end gap-2 rounded-xl border border-accent-500 bg-brand-900/80 p-3">
          <Field label="Day to add or fix" className="flex-1">
            <Input type="date" value={newDay} min={`${month}-01`} max={lastDay} onChange={(e) => setNewDay(e.target.value)} />
          </Field>
          <Button onClick={openOrAdd}>Open</Button>
        </div>
      )}

      {unsaved && (
        <DayEditor person={person} day={unsaved} workday={days.find((entry) => entry.day === unsaved)} manager={manager} onDone={() => setOpenDay(null)} />
      )}

      {!weeks.length && !unsaved && <EmptyState icon={CalendarClock} title="No hours this month" message={canEdit ? 'Days clocked on the Timeclock show here. Add a missed day with the calendar button.' : undefined} />}

      {weeks.map((week) => (
        <div key={week.start} className="space-y-1">
          <div className="flex items-center justify-between px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-accent-400">
            <span>Week of {formatDay(week.start)}</span>
            <span>
              {formatMinutes(total(week.days, now))}
              {person.contractHours ? ` of ${person.contractHours}h` : ''}
            </span>
          </div>
          {week.days.map((workday) =>
            openDay === workday.day ? (
              <DayEditor key={workday.id} person={person} day={workday.day} workday={workday} manager={manager} onDone={() => setOpenDay(null)} />
            ) : (
              <DayRow key={workday.id} workday={workday} now={now} onEdit={canEdit ? () => setOpenDay(workday.day) : undefined} />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

function DayRow({ workday, now, onEdit }: { workday: Workday; now: Date; onEdit?: () => void }) {
  const status = clockStatus(workday);
  return (
    <div className="flex items-center gap-3 rounded-lg border border-accent-500/60 bg-brand-900/70 px-3 py-2">
      <div className="w-24 shrink-0">
        <p className="text-sm font-medium text-white">
          {new Date(`${workday.day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
        </p>
        {workday.edits.length > 0 && (
          <p className="flex items-center gap-1 text-[10px] text-muted-300" title={workday.edits.map((edit) => `${edit.by.name}: ${edit.text}`).join('\n')}>
            <History className="h-3 w-3" /> edited
          </p>
        )}
      </div>
      <div className="min-w-0 flex-1 text-xs text-accent-200">
        {/* One line per shift (James, 2026-12-06), with its breaks */}
        {workday.shifts.length ? (
          workday.shifts.map((shift, index) => (
            <p key={index}>
              {shiftTimes(shift)}
              {shift.breaks.length > 0 &&
                ` · ${shift.breaks.length} break${shift.breaks.length === 1 ? '' : 's'} ${formatMinutes(breakMinutes({ shifts: [shift] }, now))}`}
            </p>
          ))
        ) : (
          <p>–</p>
        )}
        {workday.note && <p className="truncate text-muted-300">{workday.note}</p>}
      </div>
      {status === 'working' && <Badge tone="success">Working</Badge>}
      {status === 'break' && <Badge tone="warning">On a break</Badge>}
      <span className="shrink-0 text-sm font-bold text-white">{formatMinutes(workedMinutes(workday, now))}</span>
      {onEdit && <IconButton icon={Pencil} label="Edit the day" onClick={onEdit} />}
    </div>
  );
}
