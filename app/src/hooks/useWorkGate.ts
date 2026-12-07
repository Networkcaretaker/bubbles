import { useNavigate } from 'react-router-dom';
import { workdayHooks } from './workdayHooks';
import { confirmDialog } from '../stores/confirmStore';
import type { ClockStatus } from '../types/workday_interface';

const WHY: Record<ClockStatus, string> = {
  off: 'You haven’t started your day yet. Start it on the Timeclock.',
  working: '',
  break: 'You’re on a break. Tap Back to work on the Timeclock.',
  finished: 'You’ve stopped work. Tap Start on the Timeclock to begin a new shift.',
};

// Laundry app work only while working (James, 2026-12-06): whether the staff member is working (breaks count as not),
// and ask(): the popup saying why not, with Open Timeclock. Used by the menu's Work links (WorkNavLink) and the
// records pages (WorkOnly: opening a work order or batch, and their add buttons).
export function useWorkGate(staffId: string | undefined, timeclockHref = `/laundry-app/${staffId}/timeclock`) {
  const navigate = useNavigate();
  const { status, isLoading } = workdayHooks.useStaffDay(staffId);
  const working = !isLoading && status === 'working';

  const ask = async () => {
    if (isLoading) return; // Still finding out: try again in a moment
    const open = await confirmDialog({
      title: 'You need to be working',
      message: `The work pages open once you’ve started work. ${WHY[status]}`,
      confirmLabel: 'Open Timeclock',
      cancelLabel: 'Not now',
    });
    if (open) navigate(timeclockHref);
  };

  return { working, isLoading, ask };
}
