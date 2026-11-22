import { useQuery } from '@tanstack/react-query';
import { activityService, flushActivity } from '../services/activity_service';
import { flattenDays, recentDays } from '../functions/activity_functions';

// Activity is saved in groups every few seconds, so anything still waiting is saved first: then your own latest
// actions show straight away

// One person's last `days` days (one read per day)
export function useUserActivity(uid: string | undefined, days: number) {
  return useQuery({
    queryKey: ['activity', 'user', uid, days],
    enabled: Boolean(uid),
    queryFn: async () => {
      await flushActivity();
      return flattenDays(await activityService.getUserDays(uid!, recentDays(days)));
    },
  });
}

// Everyone's activity on one day (one read per person active that day)
export function useDayActivity(day: string) {
  return useQuery({
    queryKey: ['activity', 'day', day],
    queryFn: async () => {
      await flushActivity();
      return flattenDays(await activityService.getDay(day));
    },
  });
}
