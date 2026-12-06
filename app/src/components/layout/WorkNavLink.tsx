import { NavLink, useNavigate } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { workdayHooks } from '../../hooks/workdayHooks';
import { confirmDialog } from '../../stores/confirmStore';
import type { ClockStatus } from '../../types/workday_interface';

const WHY: Record<ClockStatus, string> = {
  off: 'You haven’t started your day yet. Start it on the Timeclock.',
  working: '',
  break: 'You’re on a break. Tap Back to work on the Timeclock.',
  finished: 'You’ve stopped work. Tap Start on the Timeclock to begin a new shift.',
};

// A Laundry app Work link (James, 2026-12-06): opens only while the staff member is working. Otherwise (not started,
// on a break, finished) it stays put and a popup says why, with Open Timeclock. Used by the sidebar, the phone bar
// and More. The Dashboard's Work buttons are greyed out instead.
export function WorkNavLink({ staffId, timeclockHref, onClick, ...props }: NavLinkProps & { staffId: string; timeclockHref: string }) {
  const navigate = useNavigate();
  const { status, isLoading } = workdayHooks.useStaffDay(staffId);

  const handleClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isLoading && status === 'working') return onClick?.(event);
    event.preventDefault();
    onClick?.(event); // e.g. closes the phone's More sheet
    if (isLoading) return; // Still finding out: try again in a moment
    const open = await confirmDialog({
      title: 'You need to be working',
      message: `The work pages open once you’ve started work. ${WHY[status]}`,
      confirmLabel: 'Open Timeclock',
      cancelLabel: 'Not now',
    });
    if (open) navigate(timeclockHref);
  };

  return <NavLink {...props} onClick={handleClick} />;
}
