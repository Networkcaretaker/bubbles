import {
  LayoutDashboard,
  ClipboardList,
  Layers,
  Building2,
  Briefcase,
  Contact,
  FileText,
  Receipt,
  WashingMachine,
  Shirt,
  UserCog,
  Settings,
  FileStack,
  Wrench,
  FlaskConical,
  Droplets,
  Handshake,
  Gauge,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  pinned?: boolean; // Always visible in the mobile bottom bar (keep to 4)
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

// Single source for the sidebar and the mobile navigation
export const navigation: NavGroup[] = [
  {
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard, pinned: true },
    ],
  },
  {
    title: 'Work',
    items: [
      { name: 'Work Orders', href: '/work-orders', icon: ClipboardList, pinned: true },
      { name: 'Batches', href: '/batches', icon: Layers },
      { name: 'Machines', href: '/machines', icon: Gauge },
    ],
  },
  {
    title: 'Customers',
    items: [
      { name: 'Clients', href: '/clients', icon: Building2, pinned: true },
      { name: 'Client Jobs', href: '/client-jobs', icon: Briefcase },
      { name: 'Contacts', href: '/contacts', icon: Contact },
    ],
  },
  {
    title: 'Billing',
    items: [
      { name: 'Quotes', href: '/quotes', icon: FileText },
      { name: 'Invoices', href: '/invoices', icon: Receipt, pinned: true },
    ],
  },
  {
    title: 'Setup',
    items: [
      { name: 'Services', href: '/services', icon: WashingMachine },
      { name: 'Items', href: '/items', icon: Shirt },
      { name: 'Equipment', href: '/equipment', icon: Wrench },
      { name: 'Products', href: '/products', icon: FlaskConical },
      { name: 'Wash Recipes', href: '/wash-programs', icon: Droplets },
      { name: 'Vendors', href: '/vendors', icon: Handshake },
      { name: 'Templates', href: '/templates', icon: FileStack },
      { name: 'Users', href: '/users', icon: UserCog },
      { name: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

export const navItems: NavItem[] = navigation.flatMap((group) => group.items);
