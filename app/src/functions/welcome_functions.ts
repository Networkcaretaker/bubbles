import type { LaundryCounts } from '../services/welcome_service';
import type { ClockStatus, Workday } from '../types/workday_interface';
import { formatMinutes, openShift, workedMinutes } from './workday_functions';
import { plural } from './shared_functions';

// The Laundry app's welcome line (James, 2026-12-06): under "Good morning, Jimmy", one message at a time.
// - Not working: one message about the Timeclock, shown on its own (it's why the Work buttons are greyed out)
// - Working: what needs attention (only counts above 0, most important first), rotating slowly, with a friendly
//   message every few. A message about work opens its page.
// To add a message: add a line to attentionMessages (in its place in the order) or to friendlyMessages.

export interface WelcomeMessage {
  text: string;
  to?: string; // Opens this page when tapped
}

const minutesSince = (iso: string, now: Date) => (now.getTime() - new Date(iso).getTime()) / 60_000;

// Not working: the Timeclock message
export function clockMessage(status: ClockStatus, workday: Workday | undefined, now: Date, base: string): WelcomeMessage | null {
  const to = `${base}/timeclock`;
  const hour = now.getHours();
  if (status === 'off') {
    if (hour < 12) return { text: 'A new day! Clock in on the Timeclock before you begin.', to };
    if (hour < 18) return { text: 'Ready to start? Clock in on the Timeclock first.', to };
    return { text: 'Working late? Clock in on the Timeclock first.', to };
  }
  if (status === 'break') {
    const started = openShift(workday)?.breaks.find((entry) => !entry.end)?.start;
    const minutes = started ? minutesSince(started, now) : 0;
    if (minutes >= 30) return { text: `You’ve been on a break for ${formatMinutes(minutes)}. Tap Back to work when you’re ready.`, to };
    return { text: 'Enjoy your break. Tap Back to work when you’re ready.', to };
  }
  if (status === 'finished') return { text: 'Thanks for today! Back in? Start a new shift on the Timeclock.', to };
  return null;
}

// Working: everything that needs attention, most important first (only the ones that apply)
export function attentionMessages(counts: LaundryCounts | undefined, workday: Workday | undefined, unread: number, now: Date, base: string): WelcomeMessage[] {
  const messages: WelcomeMessage[] = [];
  const add = (show: boolean, text: string, to?: string) => {
    if (show) messages.push({ text, to });
  };
  const n = (value: number | null | undefined) => value ?? 0;
  const timeclock = `${base}/timeclock`;

  // You: a long day, and a break after 4 hours (since the shift started or the last break ended)
  const worked = workday ? workedMinutes(workday, now) : 0;
  add(worked >= 600, '10 hours and counting! Still awake? Remember to Stop when you finish.', timeclock);
  add(worked >= 540 && worked < 600, `That’s a long day: ${formatMinutes(worked)} worked. Don’t forget to rest.`, timeclock);
  const shift = openShift(workday);
  const lastBreakEnd = shift?.breaks.map((entry) => entry.end).filter((end): end is string => Boolean(end)).at(-1);
  const sinceBreak = shift ? minutesSince(lastBreakEnd ?? shift.start, now) : 0;
  add(sinceBreak >= 240, `You’ve worked ${formatMinutes(sinceBreak)} without a break. Time for one?`, timeclock);

  if (counts) {
    const c = counts;
    add(n(c.overdueOrders) > 0, `${plural(n(c.overdueOrders), 'work order')} ${n(c.overdueOrders) === 1 ? 'is' : 'are'} overdue`, `${base}/work-orders`);
    add(
      n(c.dueTodayOrders) > 0,
      `${plural(n(c.dueTodayOrders), 'work order')} ${n(c.dueTodayOrders) === 1 ? 'is' : 'are'} due today and ${n(c.dueTodayOrders) === 1 ? 'isn’t' : 'aren’t'} ready yet`,
      `${base}/work-orders`,
    );
    add(n(c.dropOffsToday) > 0, `${plural(n(c.dropOffsToday), 'drop-off')} ${n(c.dropOffsToday) === 1 ? 'is' : 'are'} expected today`, `${base}/booking-in`);
    add(n(c.collectionsToday) > 0, `${plural(n(c.collectionsToday), 'collection')} to pick up today`); // No link until Logistics is built
    add(n(c.waitingInspection) > 0, `${plural(n(c.waitingInspection), 'order')} ${n(c.waitingInspection) === 1 ? 'is' : 'are'} waiting for Inspection`, `${base}/inspection`);
    add(n(c.batchesTreatment) > 0, `${batches(n(c.batchesTreatment))} ${n(c.batchesTreatment) === 1 ? 'is' : 'are'} waiting for stain treatment`, `${base}/batches?status=treatment`);
    add(n(c.batchesMachines) > 0, `${batches(n(c.batchesMachines))} ${n(c.batchesMachines) === 1 ? 'is' : 'are'} being washed or dried`, `${base}/machines`);
    add(n(c.batchesIroning) > 0, `${batches(n(c.batchesIroning))} ${n(c.batchesIroning) === 1 ? 'is' : 'are'} waiting to be ironed`, `${base}/batches?status=ironing`);
    add(n(c.batchesPacking) > 0, `${batches(n(c.batchesPacking))} ${n(c.batchesPacking) === 1 ? 'is' : 'are'} waiting to be packed`, `${base}/batches?status=packing`);
    add(n(c.deliveriesToday) > 0, `${n(c.deliveriesToday)} ${n(c.deliveriesToday) === 1 ? 'delivery goes' : 'deliveries go'} out today`); // No link until Logistics
    add(n(c.outsourcingOverdue) > 0, `${outsourced(n(c.outsourcingOverdue))} ${n(c.outsourcingOverdue) === 1 ? 'is' : 'are'} overdue from the vendor`, `${base}/batches?status=at-vendor`);
    add(n(c.outsourcingDueToday) > 0, `${outsourced(n(c.outsourcingDueToday))} ${n(c.outsourcingDueToday) === 1 ? 'is' : 'are'} due back today`, `${base}/batches?status=at-vendor`);
    add(n(c.outsourcingToSend) > 0, `${batches(n(c.outsourcingToSend))} ${n(c.outsourcingToSend) === 1 ? 'is' : 'are'} waiting to be sent to a vendor`, `${base}/batches?status=at-vendor`);
    const out = c.machinesOut ?? [];
    add(out.length === 1, `${out[0]} is out of service`, `${base}/machines`);
    add(out.length > 1, `${out.length} machines are out of service: ${out.join(', ')}`, `${base}/machines`);
  }
  add(unread > 0, unread === 1 ? 'You have new messages in 1 conversation' : `You have new messages in ${unread} conversations`, `${base}/messages`);
  return messages;
}

const batches = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;
const outsourced = (count: number) => `${count} outsourced ${count === 1 ? 'batch' : 'batches'}`;

// Friendly messages for now (no data): some for the day of the week, the time of day and the season, some any time
export function friendlyMessages(now: Date, allCaughtUp: boolean): string[] {
  const day = now.getDay();
  const hour = now.getHours();
  const messages = [
    'Clean laundry, happy clients.',
    'Thanks for all your hard work.',
    'Tip: empty the dryer lint filters, the dryers will thank you.',
    'Tip: check the pockets before washing, it saves surprises.',
  ];
  if (allCaughtUp) messages.push('All caught up. Nice work!');
  if (day === 1) messages.push('New week, fresh start.');
  if (day === 5) messages.push('It’s Friday! Let’s finish the week strong.');
  if (day === 0 || day === 6) messages.push('Weekend shift: thanks for being here.');
  if (hour < 11) messages.push('Coffee first, then laundry.');
  else if (hour < 16) messages.push('Halfway through the day, keep it up.');
  else messages.push('Nearly there for today.');
  if (now.getMonth() === 11) messages.push('Busy season: thanks for keeping it running.');
  return messages;
}

// The order the line rotates through: the attention messages with a friendly one after every 2 (null = a friendly
// one, picked when it's shown). With nothing to say, only friendly ones.
export function rotation(attention: WelcomeMessage[]): (WelcomeMessage | null)[] {
  if (!attention.length) return [null];
  const list: (WelcomeMessage | null)[] = [];
  attention.forEach((message, index) => {
    list.push(message);
    if (index % 2 === 1 || index === attention.length - 1) list.push(null);
  });
  return list;
}
