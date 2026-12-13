import { matchPath } from 'react-router-dom';
import { Briefcase, Building2, ClipboardList, Clock, LayoutDashboard, Layers, MapPin, MessagesSquare, Package, PackageOpen, SearchCheck, Shirt, WashingMachine, Wind } from 'lucide-react';
import type { NavGroup, NavItem } from './navigation';

// Laundry app and Client app (Feature Phase 9). Inside an app (/client-app/{clientId}…, /laundry-app/{staffId}…) the
// menu shows the app's own links instead of the admin ones; Bubbles LIMS (the way back) and My Profile, Messages and
// Sign Out stay. The pickers (/client-app, /laundry-app) have no id yet, so they keep the admin menu.
// The links come in groups like the admin menu: the first has no title (the dashboard). Pinned links go in the
// phone's bottom bar; with none pinned, the first four do.
export interface AppContext {
  app: 'client' | 'laundry';
  id: string; // The client or staff member the app is showing
  base: string; // "/client-app/abc"
  title: string; // "Client app"
  pickerPath: string; // Where "Change" goes
  changeLabel: string; // "Change client"
  groups: NavGroup[];
  items: NavItem[]; // Every link in the groups, in order
}

const withItems = (context: Omit<AppContext, 'items'>): AppContext => ({ ...context, items: context.groups.flatMap((group) => group.items) });

export function appContext(pathname: string): AppContext | null {
  const client = matchPath({ path: '/client-app/:id', end: false }, pathname);
  if (client?.params.id) {
    const base = `/client-app/${client.params.id}`;
    // Built so far (James, 2026-12-13): Client Jobs, then Laundry Tracker. None pinned, so all three are in the phone's bar
    return withItems({
      app: 'client',
      id: client.params.id,
      base,
      title: 'Client app',
      pickerPath: '/client-app',
      changeLabel: 'Change client',
      groups: [
        {
          items: [
            { name: 'Client Dashboard', href: base, icon: LayoutDashboard },
            { name: 'Client Jobs', href: `${base}/jobs`, icon: Briefcase },
            { name: 'Laundry Tracker', href: `${base}/tracker`, icon: MapPin },
          ],
        },
      ],
    });
  }
  const laundry = matchPath({ path: '/laundry-app/:id', end: false }, pathname);
  if (laundry?.params.id) {
    const base = `/laundry-app/${laundry.params.id}`;
    // James, 2026-12-05: Work = the app's own flows built so far (Machines, Treatment… once they're worked on);
    // Admin = the record lists. Phones pin Dashboard, Booking In and Inspection.
    // Timeclock and Messages (2026-12-06): the staff member's own, under Dashboard. Work links open only while
    // the staff member is working (needsWork: a popup with Open Timeclock otherwise; breaks count as not working).
    return withItems({
      app: 'laundry',
      id: laundry.params.id,
      base,
      title: 'Laundry app',
      pickerPath: '/laundry-app',
      changeLabel: 'Change staff member',
      groups: [
        {
          items: [
            { name: 'Dashboard', href: base, icon: LayoutDashboard, pinned: true },
            { name: 'Timeclock', href: `${base}/timeclock`, icon: Clock },
            { name: 'Messages', href: `${base}/messages`, icon: MessagesSquare },
          ],
        },
        {
          title: 'Work',
          items: [
            { name: 'Booking In', href: `${base}/booking-in`, icon: PackageOpen, pinned: true, needsWork: true },
            { name: 'Inspection', href: `${base}/inspection`, icon: SearchCheck, pinned: true, needsWork: true },
            { name: 'Washing', href: `${base}/washing`, icon: WashingMachine, needsWork: true },
            { name: 'Drying', href: `${base}/drying`, icon: Wind, needsWork: true },
            { name: 'Ironing', href: `${base}/ironing`, icon: Shirt, needsWork: true },
            { name: 'Packing', href: `${base}/packing`, icon: Package, needsWork: true },
          ],
        },
        {
          title: 'Admin',
          items: [
            { name: 'Clients', href: `${base}/clients`, icon: Building2 },
            { name: 'Client Jobs', href: `${base}/client-jobs`, icon: Briefcase },
            { name: 'Work Orders', href: `${base}/work-orders`, icon: ClipboardList },
            { name: 'Batches', href: `${base}/batches`, icon: Layers },
          ],
        },
      ],
    });
  }
  return null;
}

// The phone's bottom bar inside an app: the pinned links, or the first four when none are pinned
export function appBarItems(context: AppContext): NavItem[] {
  const pinned = context.items.filter((item) => item.pinned);
  return pinned.length ? pinned : context.items.slice(0, 4);
}
