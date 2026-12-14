import type { ActivityDay, ActivityEvent } from '../types/activity_interface';
import { localDay } from '../services/activity_service';

// Pages a logged record can be opened on: collection → route (collections not listed have no page of their own)
const RECORD_PAGES: Record<string, string> = {
  clients: '/clients',
  'client-jobs': '/client-jobs',
  contacts: '/contacts',
  bookings: '/bookings',
  users: '/users',
  roles: '/roles',
  services: '/services',
  items: '/items',
  'item-sets': '/item-sets',
  'batch-sets': '/batch-sets',
  equipment: '/equipment',
  machines: '/machines',
  products: '/products',
  'wash-programs': '/wash-programs',
  'delivery-zones': '/delivery-zones',
  vendors: '/vendors',
  suppliers: '/suppliers',
  'work-orders': '/work-orders',
  batches: '/batches',
  invoices: '/invoices',
  quotes: '/quotes',
  'label-designs': '/labels',
  templates: '/templates',
};

// Where the event's record can be opened, if it has a page and wasn't deleted
export function activityLink(event: ActivityEvent): string | undefined {
  if (event.action === 'delete' || !event.collection || !event.recordId) return undefined;
  const page = RECORD_PAGES[event.collection];
  return page ? `${page}/${event.recordId}` : undefined;
}

// "dueDate" → "due date", "serviceIds" → "services", "timestamp.updatedAt" → "updated at"
export function fieldName(field: string): string {
  const last = field.split('.').pop() ?? field;
  const plain = last.replace(/Ids$/, 's').replace(/Id$/, '');
  return plain.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
}

const VERBS: Record<string, string> = { create: 'Added', update: 'Changed', delete: 'Deleted' };

// What happened, in words, without the record's name: "Added client", "Moved work order", "Signed in"
export function activityVerb(event: ActivityEvent): string {
  if (event.action === 'session') return event.detail ?? 'Signed in';
  if (event.action === 'status') return `Moved ${event.type ?? 'record'}`;
  if (event.action === 'other') return [event.detail, event.type].filter(Boolean).join(' ');
  return [VERBS[event.action] ?? event.action, event.type].filter(Boolean).join(' ');
}

// Text after the record's name: "to Ready" for a status move, "(due date, bags)" for changed fields
export function activitySuffix(event: ActivityEvent): string | undefined {
  if (event.action === 'status' && event.detail) return `to ${event.detail}`;
  if (event.action === 'update' && event.fields?.length) {
    const names = [...new Set(event.fields.map(fieldName))];
    return `(${names.slice(0, 5).join(', ')}${names.length > 5 ? `, +${names.length - 5} more` : ''})`;
  }
  return undefined;
}

// The full sentence, e.g. for a tooltip or a test: "Changed work order WO-0046 (due date)"
export const activityText = (event: ActivityEvent) =>
  [activityVerb(event), event.label, activitySuffix(event)].filter(Boolean).join(' ');

// One event with who did it, for lists that mix people
export interface PersonEvent extends ActivityEvent {
  uid: string;
  name: string;
  day: string;
}

// All events of the given days, newest first
export function flattenDays(days: ActivityDay[]): PersonEvent[] {
  return days
    .flatMap((day) => (day.events ?? []).map((event) => ({ ...event, uid: day.uid, name: day.name, day: day.day })))
    .sort((a, b) => b.at.localeCompare(a.at));
}

// The last `count` days ending `endsDaysAgo` days ago, newest first: ['2026-11-22', '2026-11-21', …]
export function recentDays(count: number, endsDaysAgo = 0): string[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - endsDaysAgo - i);
    return localDay(date);
  });
}

// "Today", "Yesterday", "Mon 18 Nov"
export function dayHeading(day: string): string {
  if (day === localDay()) return 'Today';
  if (day === recentDays(1, 1)[0]) return 'Yesterday';
  return new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// "09:41"
export const activityTime = (at: string) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
