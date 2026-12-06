import { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { daysQuery, timeclockQuery, toWorkday, workdayService } from '../services/workday_service';
import type { DayChanges } from '../services/workday_service';
import type { Workday } from '../types/workday_interface';
import { clockStatus, currentDay, dayKey } from '../functions/workday_functions';

type Action = Parameters<typeof workdayService.clock>[1];
type Person = { id: string; name: string }; // A staff member

const daysKey = (from: string, to: string) => ['workdays', from, to] as const;

// Live days from `from` to `to`: a clock tap or an edit anywhere shows straight away
function useLiveDays(from: string, to: string, live: () => ReturnType<typeof daysQuery>) {
  const queryClient = useQueryClient();
  useEffect(() => {
    return onSnapshot(
      live(),
      (snapshot) => queryClient.setQueryData(daysKey(from, to), snapshot.docs.map((snap) => toWorkday(snap.id, snap.data()))),
      () => queryClient.invalidateQueries({ queryKey: daysKey(from, to) }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `live` builds the same query for the same days
  }, [queryClient, from, to]);
  return useQuery<Workday[]>({ queryKey: daysKey(from, to), queryFn: () => workdayService.getDays(from, to), staleTime: Infinity });
}

// The current day, updated when the date changes (a Timeclock left open overnight moves on by itself)
function useToday() {
  const [today, setToday] = useState(dayKey());
  useEffect(() => {
    const timer = setInterval(() => setToday(dayKey()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}

export const workdayHooks = {
  // Yesterday and today, live, for the Timeclock
  useTimeclock() {
    const today = useToday();
    const yesterday = dayKey(new Date(new Date(`${today}T12:00:00`).getTime() - 86_400_000));
    return { today, ...useLiveDays(yesterday, today, timeclockQuery) };
  },

  // One staff member's day on the Timeclock and its status, live (the Laundry app: Dashboard, Timeclock, Work links)
  useStaffDay(staffId: string | undefined) {
    const clock = workdayHooks.useTimeclock();
    const workday = currentDay(clock.data, staffId, clock.today);
    return { ...clock, workday, status: clockStatus(workday) };
  },

  // Everyone's days in a range (e.g. a month), live
  useDays(from: string, to: string) {
    return useLiveDays(from, to, () => daysQuery(from, to));
  },

  // The lists above update themselves, so the mutations don't need to refresh anything
  useClock() {
    return useMutation({
      mutationFn: ({ person, action, day }: { person: Person; action: Action; day?: string }) => workdayService.clock(person, action, day),
    });
  },
  useSaveDay() {
    return useMutation({
      mutationFn: ({ person, day, changes }: { person: Person; day: string; changes: DayChanges }) => workdayService.saveDay(person, day, changes),
    });
  },
  useRemoveDay() {
    return useMutation({ mutationFn: (workday: Workday) => workdayService.removeDay(workday) });
  },
};
