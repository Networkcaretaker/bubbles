import type { Timestamp as FirestoreTimestamp } from 'firebase/firestore';

// What someone did. Shown as e.g. "Added client Villa Sol", "Changed work order WO-0046 (due date)",
// "Moved batch B1 to Washing", "Issued invoice F2026-0001", "Signed in" (session: detail is the words shown).
export type ActivityAction = 'create' | 'update' | 'delete' | 'status' | 'other' | 'session';

export interface ActivityEvent {
  at: string; // ISO time it happened (on the device)
  action: ActivityAction;
  collection?: string; // e.g. 'work-orders' (gives the link to the record)
  recordId?: string;
  type?: string; // e.g. 'work order'
  label?: string; // The record's name or number at the time, e.g. 'WO-0046'
  fields?: string[]; // update: the fields that changed (names only, never the values)
  detail?: string; // status: the new status; other: the verb, e.g. 'Issued'
}

// One document per person per day (`activity/{uid}_{day}`), the day's events in a list. Writes from the app are
// grouped (see services/activity_service.ts), and days are deleted automatically after a year (TTL on expireAt).
export interface ActivityDay {
  id: string;
  uid: string;
  name: string;
  day: string; // '2026-11-22', the device's local date
  events: ActivityEvent[];
  expireAt?: FirestoreTimestamp;
}
