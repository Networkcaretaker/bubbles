import { useEffect, useState } from 'react';

// True while the media query matches, e.g. useMediaQuery('(min-width: 768px)'). Follows window resizes.
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);

  return matches;
}

// The desktop layout (sidebar showing): Tailwind's md breakpoint, as in AppShell
export function useIsDesktop(): boolean {
  return useMediaQuery('(min-width: 768px)');
}
