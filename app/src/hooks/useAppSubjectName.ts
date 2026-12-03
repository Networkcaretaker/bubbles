import { clientHooks } from './clientHooks';
import { staffHooks } from './staffHooks';
import type { AppContext } from '../components/layout/appNavigation';

// Inside the Client app or Laundry app (Feature Phase 9): who it's showing, the client's name or the staff member's
export function useAppSubjectName(context: AppContext | null): string {
  const client = clientHooks.useOne(context?.app === 'client' ? context.id : undefined);
  const staff = staffHooks.useOneNamed(context?.app === 'laundry' ? context.id : undefined);
  if (!context) return '';
  return (context.app === 'client' ? client.data?.name : staff.data?.name) ?? '…';
}
