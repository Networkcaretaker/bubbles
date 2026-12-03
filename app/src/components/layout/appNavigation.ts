import { matchPath } from 'react-router-dom';
import { Briefcase, Building2, ClipboardList, LayoutDashboard, Layers } from 'lucide-react';
import type { NavItem } from './navigation';

// Laundry app and Client app (Feature Phase 9). Inside an app (/client-app/{clientId}…, /laundry-app/{staffId}…) the
// menu shows the app's own links instead of the admin ones; Bubbles LIMS (the way back) and My Profile, Messages and
// Sign Out stay. The pickers (/client-app, /laundry-app) have no id yet, so they keep the admin menu.
export interface AppContext {
  app: 'client' | 'laundry';
  id: string; // The client or staff member the app is showing
  base: string; // "/client-app/abc"
  title: string; // "Client app"
  pickerPath: string; // Where "Change" goes
  changeLabel: string; // "Change client"
  items: NavItem[];
}

export function appContext(pathname: string): AppContext | null {
  const client = matchPath({ path: '/client-app/:id', end: false }, pathname);
  if (client?.params.id) {
    const base = `/client-app/${client.params.id}`;
    return {
      app: 'client',
      id: client.params.id,
      base,
      title: 'Client app',
      pickerPath: '/client-app',
      changeLabel: 'Change client',
      items: [
        { name: 'Client Dashboard', href: base, icon: LayoutDashboard },
        { name: 'Client Jobs', href: `${base}/jobs`, icon: Briefcase, soon: true },
      ],
    };
  }
  const laundry = matchPath({ path: '/laundry-app/:id', end: false }, pathname);
  if (laundry?.params.id) {
    const base = `/laundry-app/${laundry.params.id}`;
    return {
      app: 'laundry',
      id: laundry.params.id,
      base,
      title: 'Laundry app',
      pickerPath: '/laundry-app',
      changeLabel: 'Change staff member',
      items: [
        { name: 'Staff Dashboard', href: base, icon: LayoutDashboard },
        { name: 'Clients', href: `${base}/clients`, icon: Building2 },
        { name: 'Client Jobs', href: `${base}/client-jobs`, icon: Briefcase },
        { name: 'Work Orders', href: `${base}/work-orders`, icon: ClipboardList },
        { name: 'Batches', href: `${base}/batches`, icon: Layers },
      ],
    };
  }
  return null;
}
