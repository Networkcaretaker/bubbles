import { Timestamp, arrayUnion, collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase/config';
import { friendlyError } from './firebase/crud';
import type { ActivityDay, ActivityEvent } from '../types/activity_interface';

// Activity log: what each person did, one document per person per day (`activity/{uid}_{day}`).
//
// Kept cheap on purpose: events wait here and are saved together, at most one write per person per day every
// FLUSH_MS (and straight away when the app is hidden, closed or signed out). Logging never gets in the way: it
// doesn't wait, and a failed save is retried with the next one and otherwise only noted in the console.

const FLUSH_MS = 15_000;
const KEEP_DAYS = 365; // Firestore deletes a day's document after this (TTL policy on expireAt)
const MAX_QUEUE = 500; // If saving keeps failing, the oldest waiting events are dropped
const MAX_TEXT = 120;

interface Queued {
  uid: string;
  name: string;
  day: string;
  event: ActivityEvent;
}

let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;

// The device's local date, e.g. '2026-11-22'
export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const cut = (text: string | undefined) => (text && text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text);

// Records something the signed-in person did. Safe to call anywhere; never throws, never waits.
//   logActivity({ action: 'status', collection: 'work-orders', recordId, type: 'work order', label: 'WO-0046', detail: 'Ready' })
export function logActivity(event: Omit<ActivityEvent, 'at'>): void {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const now = new Date();
    // Only fields that are set (Firestore doesn't take undefined inside a list)
    const clean = Object.fromEntries(
      Object.entries({
        ...event,
        label: cut(event.label),
        detail: cut(event.detail),
        fields: event.fields?.length ? event.fields.slice(0, 30) : undefined,
        at: now.toISOString(),
      }).filter(([, value]) => value !== undefined && value !== ''),
    ) as unknown as ActivityEvent;

    queue.push({ uid: user.uid, name: user.displayName || user.email || 'Unknown', day: localDay(now), event: clean });
    if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
    if (!timer) timer = setTimeout(() => void flushActivity(), FLUSH_MS);
  } catch (error) {
    console.warn("Couldn't log activity", error);
  }
}

// Shorthand for an event about one record:
//   logRecord('status', 'work-orders', 'work order', order.id, 'WO-0046', { detail: 'Ready' })
export function logRecord(
  action: ActivityEvent['action'],
  collectionName: string,
  type: string,
  recordId: string,
  label: string | undefined,
  extra: Pick<ActivityEvent, 'fields' | 'detail'> = {},
): void {
  logActivity({ action, collection: collectionName, recordId, type, label, ...extra });
}

// Saves everything waiting: one write per person and day. Called on a timer, when the app is hidden, and before
// signing out (the rules only let people write their own days, so it must happen while they're still signed in).
export function flushActivity(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (flushing) return flushing.then(() => (queue.length ? flushActivity() : undefined));
  const uid = auth.currentUser?.uid;
  const mine = queue.filter((item) => item.uid === uid);
  queue = queue.filter((item) => item.uid !== uid); // Someone else's (signed out before saving) can't be saved now
  if (!mine.length) return Promise.resolve();

  const groups = new Map<string, Queued[]>();
  for (const item of mine) groups.set(item.day, [...(groups.get(item.day) ?? []), item]);

  flushing = Promise.all(
    [...groups.entries()].map(async ([day, items]) => {
      const last = items[items.length - 1];
      const expireAt = Timestamp.fromDate(new Date(new Date(`${day}T12:00:00`).getTime() + KEEP_DAYS * 86_400_000));
      try {
        await setDoc(
          doc(db, 'activity', `${last.uid}_${day}`),
          { uid: last.uid, name: last.name, day, events: arrayUnion(...items.map((item) => item.event)), expireAt },
          { merge: true },
        );
      } catch (error) {
        console.warn("Couldn't save activity, will try again", error);
        queue = [...items, ...queue].slice(-MAX_QUEUE);
        if (!timer) timer = setTimeout(() => void flushActivity(), FLUSH_MS * 4);
      }
    }),
  ).then(() => {
    flushing = null;
  });
  return flushing;
}

// Save straight away when the app goes into the background or is closed (phones often never "close" a tab)
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushActivity();
  });
  window.addEventListener('pagehide', () => void flushActivity());
}

// ---------- Reading ----------

const asDay = (snap: { id: string; data: () => unknown }) => ({ ...(snap.data() as ActivityDay), id: snap.id });

export const activityService = {
  // One person's days, newest first: one read per day asked for (days with nothing done are skipped)
  async getUserDays(uid: string, days: string[]): Promise<ActivityDay[]> {
    try {
      const snaps = await Promise.all(days.map((day) => getDoc(doc(db, 'activity', `${uid}_${day}`))));
      return snaps.filter((snap) => snap.exists()).map(asDay);
    } catch (error) {
      throw friendlyError('load activity', error);
    }
  },

  // Everyone's activity on one day: one read per person who did something
  async getDay(day: string): Promise<ActivityDay[]> {
    try {
      const snapshot = await getDocs(query(collection(db, 'activity'), where('day', '==', day)));
      return snapshot.docs.map(asDay);
    } catch (error) {
      throw friendlyError('load activity', error);
    }
  },
};
