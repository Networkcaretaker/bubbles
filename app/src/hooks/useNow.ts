import { useEffect, useState } from 'react';

// The current time, updated every `intervalMs` (default a minute), for countdowns like "ends in 12 min"
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
