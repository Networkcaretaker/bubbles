import {
  Briefcase,
  Building2, CalendarDays,
  ClipboardList,
  Contact,
  Droplets,
  FileText,
  FlaskConical,
  Gauge,
  Handshake,
  Store,
  Layers,
  Layers2,
  Map as MapIcon,
  Boxes,
  Receipt,
  Shirt,
  WashingMachine,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BadgeTone } from '../components/ui/Badge';
import type { Conversation, RecordLink, TopicStatus } from '../types/message_interface';

export const TOPIC_STATUSES: { value: TopicStatus; label: string; tone: BadgeTone }[] = [
  { value: 'idea', label: 'Idea', tone: 'purple' },
  { value: 'planned', label: 'Planned', tone: 'brand' },
  { value: 'doing', label: 'In progress', tone: 'warning' },
  { value: 'done', label: 'Done', tone: 'success' },
];

export const statusInfo = (status: TopicStatus | null | undefined) => TOPIC_STATUSES.find((entry) => entry.value === status);

// What to call a conversation: a topic's title, or the other people in a private one ("Ana, Pedro")
export function conversationTitle(conversation: Conversation, myUid: string | undefined): string {
  if (conversation.kind === 'topic') return conversation.title || 'Untitled topic';
  if (conversation.title) return conversation.title;
  const others = conversation.memberIds.filter((uid) => uid !== myUid).map((uid) => conversation.memberNames[uid] ?? 'Someone');
  return others.length ? others.join(', ') : 'Just you';
}

// New messages since I last opened it (my own messages never count)
export function isUnread(conversation: Conversation, myUid: string | undefined): boolean {
  if (!myUid || !conversation.lastMessage || conversation.lastMessage.author.uid === myUid) return false;
  return conversation.lastMessageAt > (conversation.readBy[myUid] ?? '');
}

export const newestFirst = (conversations: Conversation[]) =>
  [...conversations].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

// The kinds of record a message can link to. The collection is also the page's path (/batches/{id}).
export interface LinkSection {
  collection: string;
  name: string; // "Work order"
  plural: string; // "Work orders", for the picker
  icon: LucideIcon;
  label: (record: Record<string, unknown>) => string | undefined; // Leave undefined to use the record's name
}

const numbered = (prefix: string) => (record: Record<string, unknown>) =>
  typeof record.number === 'number' ? `${prefix}-${String(record.number).padStart(4, '0')}` : undefined;

export const LINK_SECTIONS: LinkSection[] = [
  { collection: 'work-orders', name: 'Work order', plural: 'Work orders', icon: ClipboardList, label: numbered('WO') },
  {
    collection: 'batches',
    name: 'Batch',
    plural: 'Batches',
    icon: Layers,
    label: (record) =>
      typeof record.number === 'number'
        ? `B${record.number}${record.subNumber ? `.${record.subNumber}` : ''} ${typeof record.name === 'string' ? record.name : ''}`.trim()
        : undefined,
  },
  { collection: 'clients', name: 'Client', plural: 'Clients', icon: Building2, label: () => undefined },
  { collection: 'client-jobs', name: 'Client Job', plural: 'Client Jobs', icon: Briefcase, label: () => undefined },
  { collection: 'contacts', name: 'Contact', plural: 'Contacts', icon: Contact, label: () => undefined },
  { collection: 'bookings', name: 'Booking', plural: 'Bookings', icon: CalendarDays, label: () => undefined },
  { collection: 'quotes', name: 'Quote', plural: 'Quotes', icon: FileText, label: numbered('QU') },
  { collection: 'invoices', name: 'Invoice', plural: 'Invoices', icon: Receipt, label: () => undefined },
  { collection: 'services', name: 'Service', plural: 'Services', icon: WashingMachine, label: () => undefined },
  { collection: 'items', name: 'Item', plural: 'Items', icon: Shirt, label: () => undefined },
  { collection: 'item-sets', name: 'Item set', plural: 'Item sets', icon: Boxes, label: () => undefined },
  { collection: 'batch-sets', name: 'Batch set', plural: 'Batch sets', icon: Layers2, label: () => undefined },
  { collection: 'equipment', name: 'Equipment', plural: 'Equipment', icon: Wrench, label: () => undefined },
  { collection: 'machines', name: 'Machine', plural: 'Machines', icon: Gauge, label: () => undefined },
  { collection: 'products', name: 'Product', plural: 'Products', icon: FlaskConical, label: () => undefined },
  { collection: 'wash-programs', name: 'Wash recipe', plural: 'Wash recipes', icon: Droplets, label: () => undefined },
  { collection: 'delivery-zones', name: 'Delivery zone', plural: 'Delivery zones', icon: MapIcon, label: () => undefined },
  { collection: 'vendors', name: 'Vendor', plural: 'Vendors', icon: Handshake, label: () => undefined },
  { collection: 'suppliers', name: 'Supplier', plural: 'Suppliers', icon: Store, label: () => undefined },
];

export const linkSection = (collection: string) => LINK_SECTIONS.find((section) => section.collection === collection);

// Record pages written as app addresses in a message, e.g. "https://…/work-orders/abc123" or "/batches/xyz".
// Only the kinds above; one link per record.
export function linksInText(text: string): Omit<RecordLink, 'label'>[] {
  const names = LINK_SECTIONS.map((section) => section.collection).join('|');
  const pattern = new RegExp(`(?:^|[\\s(/])(${names})/([A-Za-z0-9_-]{6,})`, 'g');
  const found: Omit<RecordLink, 'label'>[] = [];
  for (const match of text.matchAll(pattern)) {
    if (!found.some((link) => link.collection === match[1] && link.id === match[2])) found.push({ collection: match[1], id: match[2] });
  }
  return found;
}

// Adds links that aren't already in the list
export function mergeLinks(links: RecordLink[], more: RecordLink[]): RecordLink[] {
  const merged = [...links];
  for (const link of more) {
    if (!merged.some((entry) => entry.collection === link.collection && entry.id === link.id)) merged.push(link);
  }
  return merged;
}

// "14:05" today, "Mon 14:05" this week, else "2 Dec"
export function messageTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;
  const days = (now.getTime() - date.getTime()) / 86_400_000;
  if (days < 6) return `${date.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
}
