import {
  ClipboardList,
  Layers,
  Building2,
  Briefcase,
  Contact,
  FileText,
  Receipt,
  WashingMachine,
  Shirt,
  Boxes,
  Layers2,
  UserCog,
  ShieldCheck,
  Settings,
  Wrench,
  FlaskConical,
  Droplets,
  Handshake,
  Gauge,
  WashingMachineIcon,
  Users,
  Bubbles,
  ScrollText,
  Tag,
  Image as ImageIcon,
  QrCode,
  Truck,
  Map as MapIcon,
  Route,
  Banknote,
  MessagesSquare,
  Clock,
  CalendarClock,
  CalendarDays,
  UserRoundCog,
  Store,
  Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  pinned?: boolean; // Always visible in the mobile bottom bar (keep to 4)
  count?: 'unreadMessages'; // Shows a live count next to it (and a dot on the phone's More button)
  soon?: boolean; // Not built yet: shown greyed with "Soon", can't be tapped
  needsWork?: boolean; // Laundry app Work links: open only while the staff member is working, else a popup (WorkNavLink)
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

// Single source for the sidebar and the mobile navigation
export const navigation: NavGroup[] = [
  {
    items: [
      { name: 'Bubbles LIMS', href: '/', icon: Bubbles, pinned: true },
    ],
  },
  {
    title: 'Work',
    items: [
      { name: 'Work Orders', href: '/work-orders', icon: ClipboardList, pinned: true },
      { name: 'Batches', href: '/batches', icon: Layers, pinned: true  },
      { name: 'Machines', href: '/machines', icon: Gauge, pinned: true },
      { name: 'Logistics', href: '/trips', icon: Route },
      { name: 'Outsourcing', href: '/outsourcing', icon: Truck },
      { name: 'Stock', href: '/stock', icon: Warehouse },
    ],
  },
  {
    title: 'Customers',
    items: [
      { name: 'Clients', href: '/clients', icon: Building2 },
      { name: 'Client Jobs', href: '/client-jobs', icon: Briefcase },
      { name: 'Contacts', href: '/contacts', icon: Contact },
      { name: 'Bookings', href: '/bookings', icon: CalendarDays },
    ],
  },
  {
    title: 'Billing',
    items: [
      { name: 'Quotes', href: '/quotes', icon: FileText },
      { name: 'Invoices', href: '/invoices', icon: Receipt },
      { name: 'Payments', href: '/payments', icon: Banknote },
    ],
  },
  {
    title: 'Setup',
    items: [
      { name: 'Services', href: '/services', icon: WashingMachine },
      { name: 'Items', href: '/items', icon: Shirt },
      { name: 'Item Sets', href: '/item-sets', icon: Boxes },
      { name: 'Batch Sets', href: '/batch-sets', icon: Layers2 },
      { name: 'Equipment', href: '/equipment', icon: Wrench },
      { name: 'Products', href: '/products', icon: FlaskConical },
      { name: 'Wash Recipes', href: '/wash-programs', icon: Droplets },
      { name: 'Delivery Zones', href: '/delivery-zones', icon: MapIcon },
      { name: 'Vendors', href: '/vendors', icon: Handshake },
      { name: 'Suppliers', href: '/suppliers', icon: Store },
      { name: 'Labels', href: '/labels', icon: Tag },
      { name: 'Logos', href: '/logos', icon: ImageIcon },
      { name: 'QR Codes', href: '/qr-codes', icon: QrCode },
    ],
  },
  {
    title: 'Admin',
    items: [
      { name: 'Users', href: '/users', icon: UserCog },
      { name: 'Roles', href: '/roles', icon: ShieldCheck },
      { name: 'Settings', href: '/settings', icon: Settings },
    ],
  },
  {
    title: 'Staff',
    items: [
      { name: 'Staff', href: '/staff', icon: UserRoundCog },
      { name: 'Timeclock', href: '/timeclock', icon: Clock },
      { name: 'Hours', href: '/hours', icon: CalendarClock },
    ],
  },
  {
    title: 'Apps',
    items: [
      { name: 'Laundry App', href: '/laundry-app', icon: WashingMachineIcon },
      { name: 'Client App', href: '/client-app', icon: Users },
    ],
  },
  {
    title: 'Dev',
    items: [
      { name: 'Updates', href: '/dev/updates', icon: ScrollText },
    ],
  },
];

export const navItems: NavItem[] = navigation.flatMap((group) => group.items);

// With My Profile and Sign Out at the bottom of the menu (sidebar), not in a group
export const messagesItem: NavItem = { name: 'Messages', href: '/messages', icon: MessagesSquare, count: 'unreadMessages' };
