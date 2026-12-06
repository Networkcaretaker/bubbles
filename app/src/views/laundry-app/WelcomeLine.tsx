import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { welcomeService } from '../../services/welcome_service';
import { messageHooks } from '../../hooks/messageHooks';
import { useNow } from '../../hooks/useNow';
import { attentionMessages, clockMessage, friendlyMessages, rotation } from '../../functions/welcome_functions';
import type { WelcomeMessage } from '../../functions/welcome_functions';
import { dayKey } from '../../functions/workday_functions';
import type { ClockStatus, Workday } from '../../types/workday_interface';

const ROTATE_MS = 12_000; // Slowly (James, 2026-12-06)
const FADE_MS = 400;
const REFRESH_MS = 5 * 60_000; // The counts: at most every 5 minutes, and only while working

// The Dashboard's welcome line (functions/welcome_functions.ts has the messages). Not working: the Timeclock message.
// Working: what needs attention and friendly messages, one at a time, fading from one to the next.
export function WelcomeLine({ status, workday, loading, base }: { status: ClockStatus; workday: Workday | undefined; loading: boolean; base: string }) {
  const now = useNow(30_000);
  const today = dayKey(now);
  const working = status === 'working';
  const unread = messageHooks.useUnreadCount();
  const { data: counts } = useQuery({
    queryKey: ['laundry-welcome', today],
    queryFn: () => welcomeService.getLaundryCounts(today),
    enabled: working,
    staleTime: REFRESH_MS,
    refetchInterval: working ? REFRESH_MS : false,
  });

  const [tick, setTick] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!working) return;
    let fade: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      setVisible(false);
      fade = setTimeout(() => {
        setTick((current) => current + 1);
        setVisible(true);
      }, FADE_MS);
    }, ROTATE_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(fade);
    };
  }, [working]);

  const attention = attentionMessages(counts, workday, unread, now, base);
  const list = rotation(attention);
  const slot = list[tick % list.length];
  // A friendly message is picked when its turn comes (and stays until the next turn)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new pick each turn only, not every minute
  const friendly = useMemo(() => pick(friendlyMessages(new Date(), attention.length === 0)), [tick, attention.length === 0]);

  let message: WelcomeMessage;
  if (loading) message = { text: 'Welcome to the laundry app.' };
  else if (!working) message = clockMessage(status, workday, now, base) ?? { text: 'Welcome to the laundry app.' };
  else message = slot ?? { text: friendly };

  return (
    <p className={`mt-2 min-h-[3rem] text-accent-100 transition-opacity duration-300 sm:min-h-[1.5rem] ${visible ? 'opacity-100' : 'opacity-0'}`}>
      {message.to ? (
        <Link to={message.to} className="font-medium text-accent-300 transition-colors hover:text-white">
          {message.text}
        </Link>
      ) : (
        message.text
      )}
    </p>
  );
}

const pick = (messages: string[]) => messages[Math.floor(Math.random() * messages.length)];
