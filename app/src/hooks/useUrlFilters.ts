import { useSearchParams } from 'react-router-dom';

// A list's search and filters, kept in the page address (/client-jobs?client=abc&status=active).
// They stay applied when the filter panel is closed, and survive Back, refresh and shared links.
// Links into a list can open it already filtered by adding the same keys to the address.
//   const filters = useUrlFilters(['q', 'client', 'type', 'status']);
//   filters.values.client; filters.set('client', id); filters.clear(); filters.active
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();

  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<K, string>;

  // Several filters in one change (two set() calls in a row could overwrite each other).
  // replace: changing a filter does not add a Back step for every keystroke or choice.
  const setMany = (changes: Partial<Record<K, string>>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes) as [K, string][]) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  const set = (key: K, value: string) => setMany({ [key]: value } as Partial<Record<K, string>>);

  const clear = () =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        keys.forEach((key) => next.delete(key));
        return next;
      },
      { replace: true },
    );

  const active = keys.some((key) => values[key] !== '');

  return { values, set, setMany, clear, active };
}
