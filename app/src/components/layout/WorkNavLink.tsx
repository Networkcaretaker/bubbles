import { NavLink } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { useWorkGate } from '../../hooks/useWorkGate';

// A Laundry app Work link (James, 2026-12-06): opens only while the staff member is working. Otherwise (not started,
// on a break, finished) it stays put and a popup says why, with Open Timeclock. Used by the sidebar, the phone bar
// and More. The Dashboard's Work buttons are greyed out instead.
export function WorkNavLink({ staffId, timeclockHref, onClick, ...props }: NavLinkProps & { staffId: string; timeclockHref: string }) {
  const { working, ask } = useWorkGate(staffId, timeclockHref);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (working) return onClick?.(event);
    event.preventDefault();
    onClick?.(event); // e.g. closes the phone's More sheet
    void ask();
  };

  return <NavLink {...props} onClick={handleClick} />;
}
