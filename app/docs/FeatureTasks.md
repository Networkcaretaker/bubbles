# Bubbles LIMS – Feature Tasks

The phases after the workflow build ([WorkflowTasks.md](WorkflowTasks.md)), numbered afresh. The spec is still
[workflow.md](workflow.md): when a decision changes, update it there as well as here.

Work one phase at a time. Finish and test a phase before starting the next.

---

## Phase 0 – Prep
- [ ] Start a branch for these tasks once `workflow` is merged (James)

## Phase 1 – Dashboard *(was Workflow Phase 11; outline; when the app has enough test data)*
Decision (James, 2026-11-16): the Dashboard keeps its sample data (`views/dashboard/sampleData.ts`, marked "Sample
data") until there's enough test data to show. Then each widget is connected here, not during the other phases.
- [ ] Work orders in progress: count of received / processing / ready / out for delivery, by stage, plus "N pickups
      scheduled". The sample's stages are the old ones (Inspecting, Quality check) and need replacing
- [ ] Due soon: active orders that are overdue, due today or due tomorrow, soonest first, each linking to its order.
      `dueState()` and the shared `DueBadge` (`views/work-orders/`) already exist from Phase 3
- [ ] KPI tiles: received today, due today, completed this week (from `dateReceived`, `dueDate`, `dateHandedOver`),
      revenue this month (needs Phase 8/10)
- [ ] Items processed per day (needs Phase 4 counts or Phase 5 process steps)
- [ ] Top clients by revenue and service mix (need Phase 8 charge lines)
- [ ] Recent activity across the team (needs an activity log; see Later)
- [ ] Remove the "Sample data" badge and the sample file once every widget is connected

## Phase 2 – Issues and photos *(was Workflow Phase 12; outline; moved from 4c, James 2026-11-16)*
- [ ] Issues: note + photos, linked to a batch (optionally an item line), where found (intake, after washing, ironing),
      status (found → reported to client → in treatment → removed / cannot be removed)
- [ ] Raising an issue offers to move the affected items into a sub-batch (4b's split; the 5d "send for treatment"
      shortcut is where issues found at ironing will start)
- [ ] Closing an issue as "cannot be removed" (moved from 5d): the client is told, the item is packed separately with its
      label (Phase 6)
- [ ] Firebase Storage rules for the photos (Storage is already activated)

## Phase 3 – Time tracking (labour) *(was Workflow Phase 13; outline; James, 2026-11-19)*
Based on James's Task Timer (`.docs/taskTimer/`, built and used at work): tasks with sub-tasks, one timer running at a
time (starting another stops it), each stop saves a log (start, end, duration, note), totals, JSON export / import,
stored only in that browser. Bringing it into the app gives the labour time a work order takes, alongside process
steps (which time the machines and steps, not the people).
- [ ] Time logs in the database: who, task type, optional detail (like the timer's sub-tasks), start, end, note, and
      optionally the work order and batch it was for
- [ ] Task types from a list so they can be added up: Sorting, Counting, Inspection, Treatment, Ironing, Folding, Packing,
      Loading, Delivery, Admin, Other
- [ ] One timer per person: starting a new task stops the running one
- [ ] Start where the work is ("Start: Counting B1" on the batch, "Start: Packing" on the work order), and a running
      timer pill in the app shell (current task, clock, Stop) on every page; fits the Apps → Laundry screens
- [ ] Ironing / treatment steps: starting the step can start the person's timer, so it isn't timed twice
- [ ] Labour on the work order (by task, by person); averages over time (minutes per item counted, per load folded)
      to check prices cover the labour (feeds the services and pricing review)
- [ ] With the stock (James, 2026-12-13): the cost of the products used in each wash (from the delivery prices, oldest
      first) per batch and work order, added to the labour for the total cost of a job
- [ ] Optional: import the timer's JSON export so existing timings aren't lost

## Phase 4 – Quicker counting: auto-complete on the item line form *(James, 2026-11-19)*
- [ ] Category filter above the item list, remembered while adding several lines (starts on the batch's main category);
      a search box on the item list
- [ ] Size chosen for you: the only size; else the size last used in this batch; else standard → single → medium
- [ ] Quantity starts at 1, with − / + buttons
- [ ] Per-item services: only the ones the item has prices for, its default process ticked (fits the pricing review)
- [ ] "Add and next": saves the line and keeps the form open with category, size and group remembered

## Phase 5 – Label designs by job type *(James 2026-12-01; package labels built 2026-12-02)*
- [x] Package designs have "Use for job types" (on the label design): batches of those Client Jobs print with it.
      One design per job type; picking one another design has moves it. Chosen design: the batch's, else the job
      type's, else the Default
- [x] The batch still lets you change the design; its dropdown marks the job type's design
- [x] Stained labels the same way (2026-12-02): job types on stained designs, and a Stained label dropdown on the batch
- [ ] Later, if needed: intake bag and vendor labels by job type

## Phase 6 – Install from a QR code *(idea, James 2026-12-02; for later)*
- [ ] An install page (e.g. /install) that a QR code opens (the QR code made in Setup → QR Codes)
- [ ] Android (Chrome, Edge, Samsung): an "Install Bubbles" button that opens the phone's own install prompt
      (beforeinstallprompt)
- [ ] iPhone / iPad: the steps shown instead (Share → Add to Home Screen; Apple has no install prompt), and a note to
      open the page in Safari when it's opened inside WhatsApp, Instagram etc.
- [ ] Already installed: say so, or open the app
- [ ] Maybe later: Google Play and Microsoft Store listings (PWABuilder); the Apple App Store isn't worth it for a PWA

## Phase 7 – Messages *(James 2026-12-02)*
A place in the app for the team (James and the two owners for now) to talk about the app, instead of WhatsApp. Built
to grow: the client app will use the same conversations later (`kind: 'client'`, stricter rules).

Decisions (James, 2026-12-02):
- Conversations, not one stream. **Topic**: has a title, open to everyone with a login. **Private**: only the people
  in it see it (2 or more), no title needed
- Everyone with a login can message for now
- People can delete their own messages (all delete functions get reviewed later); whoever started a conversation can
  delete it with its messages
- Topics can have a status, like a simple kanban: **Idea → Planned → In progress → Done**, or no status for a plain
  chat. Anyone can change it. A Board view shows topics by status
- No notifications yet (a future feature): an unread count on Messages in the sidebar and on the phone's More button
- Messages in the sidebar's fixed top part (not Apps)

Data (Firestore):
- `conversations/{id}`: kind, title, status, memberIds (private only), createdBy/createdAt, lastMessage (text,
  author), lastMessageAt, readBy `{ uid: time }`
- `conversations/{id}/messages/{id}`: text, author, createdAt, links `[{ collection, id, label }]`
- Rules: topics readable by all staff, private ones by their members; a message only by its author; delete own
  messages; nothing edited after sending (editing maybe later)

Build:
- [x] 7a Rules, types, service, live hooks (conversation list and open thread update by themselves)
- [x] 7b Messages page: List and Board views, unread dots, New topic / New private conversation
- [x] 7c Conversation page: messages oldest first, composer (Enter sends, Shift+Enter new line), delete own
      message, status and title, delete conversation
- [x] 7d Record links: a Link button in the composer (pick work order, batch, client, Client Job, quote, invoice…)
      and app addresses pasted in the text become chips that open the record
- [x] 7e Unread count in the sidebar and on the phone's More button
- [ ] Rules deployed (2026-12-02). Still to do: test with two logins: topic,
      private conversation, links, delete, Board, unread count
- [ ] Later: "Send in a message" button on record pages; edit own message; notifications (push); client app
      conversations; who can see what with the roles task

## Phase 8 – Staff: timeclock and hours *(James 2026-12-03)*
A basic workday tracker: how many hours each member of staff worked. Separate from Phase 3 (Time tracking), which
times jobs for time-and-motion studies and isn't linked to hours worked.

Decisions (James, 2026-12-03):
- Staff are the app's users (all staff have a login); no separate staff records for now
- Start / Break / Back / Stop, on your own device or on the laundry computer. The laundry computer stays signed in:
  the Timeclock lists everyone and each person taps their own name's buttons (trust-based for now; a PIN could come
  later)
- One shift a day with any number of breaks. A shift that runs past midnight belongs to the day it started
- Times can be edited by hand: your own, or anyone's for managers and owners (and developers). Every edit is kept
  on the day: who, when, what changed (old → new)
- In the Admin group: Timeclock and Hours

Data (Firestore): `workdays/{uid}_{day}`: uid, name, day, start, end, breaks `[{ start, end }]`, note, edits
`[{ at, by, text }]`, createdBy/createdAt, updatedBy/updatedAt. Rules: any staff can read and clock; managers can
delete a day.

Build:
- [x] 8a Rules, types, service, hooks (Timeclock live)
- [x] 8b Timeclock: everyone's status today (not started / working / on break / finished), with the buttons; you first
- [x] 8c Hours: a month at a time; managers see everyone's totals and pick a person; each day's start, end, breaks,
      hours worked; week and month totals
- [x] 8d Edit a day (start, end, breaks, note) and add a missed day; edits logged and shown on the day
- [ ] Rules deployed (2026-12-03). Still to test: clocking yourself and someone else, breaks, a shift past midnight,
      editing (own vs someone else's as a manager), adding a missed day, the edit log
- [ ] Later: PIN on the laundry computer; overtime / expected hours; export for payroll; staff details (contract,
      hourly rate) on the user page
- [x] **Shifts** (James, 2026-12-06): Carry on lost the Stop time, so the gap counted as worked. A day now has
      `shifts: [{ start, end, breaks }]` (replaces start, end, breaks); after Stop the button is **Start** and begins a
      new shift. Hours shows one line per shift; the day editor edits shifts (Add a shift). Rules deployed; saved days
      converted to one shift each (backup taken first)
- [x] `workdays/XSZL9qRydWG2HDPyOqBd_2026-12-03` (Jimmy, 09:30–11:30) wasn't converted: its id started with another
      staff id than its `staffId` (left over from the move to staff records), so the rules refused any change to it.
      Moved to `pgioLFz7EmYPBH1dAt6O_2026-12-03` as one shift, edit log kept (James OK'd, 2026-12-06)

### 8e Staff section *(James 2026-12-03)*
Not every user is staff (developers, clients later), and staff don't have to have a login. So staff get their own
records, and the Timeclock and Hours show only staff.

Decisions (James, 2026-12-03):
- New **Staff** group in the menu: Staff, Timeclock, Hours (moved out of Admin)
- A staff member: first and last name, phone, job title, Active / Left, start date, contracted hours per week, and an
  optional linked user (one staff member per user). Left = off the Timeclock, still in Hours
- Private details: hourly rate, ID number (DNI/NIE), social security number (NSS), notes. Kept in a separate record
  (`staff/{id}/private/details`) that only owners, managers, developers and the staff member themselves can read
- Owners and managers (and developers) add and change staff; everyone can see the list
- Workdays belong to the staff member (`workdays/{staffId}_{day}`, `staffId` field). "Your own" = the staff member
  linked to your login. The days clocked so far get moved once staff are added and linked (one-off step)
- The link is stored on the staff record only (users are written by the Cloud Functions); the user's `staffId` field
  stays unused

- [x] Staff: rules, types, service, hooks; list, add form, staff page (details, login, private details, hours link)
- [x] Timeclock and Hours use staff (active staff on the Timeclock; Hours worked vs contracted hours)
- [x] Deploy the rules (staff, workdays by staff), 2026-12-03
- [ ] Move the days clocked so far to the staff records (after James adds and links staff)
- [x] Change (James 2026-12-03): no duplicated details. A staff member is a user plus work details: the form starts
      with the user, then started on, finished on (for reference when someone leaves), contracted hours and status.
      Name, phone and email come from the user record (`useNamed`); no job title. Every staff member has a login

## Phase 9 – Laundry app and Client app: first sketch *(James 2026-12-03)*
Demo versions to build a picture of the two apps a little at a time. They'll be stand-alone apps later; for now
they live in this app under Apps. Mobile-first and touch-first (phones and tablets): apart from the app shell, the
desktop version looks like the phone, with 2 columns from tablet size up. Buttons have no right chevron;
chevrons are only for things that expand (James, 2026-12-04). Sections will flow like wizards, so each step gets a
Back button (AppPage `back`), added as we build (James, 2026-12-04; first on the Machines step).

Decisions (James, 2026-12-03):
- **Client app**: Apps → Client App opens a client picker; picking one opens `/client-app/{clientId}`, the client's
  dashboard (welcome message). Menu: Client Dashboard, Client Jobs (placeholder, "Soon"; later
  `/client-app/{clientId}/jobs`)
- **Laundry app**: Apps → Laundry App opens a staff picker; picking one opens `/laundry-app/{staffId}`, the staff
  dashboard (welcome message). Menu: Staff Dashboard, Work Orders, Batches, at `/laundry-app/{staffId}/work-orders`
  and `/batches` (the admin lists for now, replaced by touch versions later). 2026-12-04: Clients and Client Jobs added
  (`/laundry-app/{staffId}/clients`, `/client-jobs`, the admin lists for now). Dashboard in two groups split by a
  line: Deliveries, Booking In, Inspection, Machines, Ironing, Packing (placeholders, "Soon", no links: James will
  explain what they do), then Clients, Client Jobs, Work Orders, Batches. Phone bar: Bubbles LIMS + the first 4 app
  links + More. Later 2026-12-04 (temporary, existing lists): Booking In opens Work Orders filtered to Scheduled (new
  orders); Inspection, Ironing, Packing open Batches filtered to Sorting / Ironing / Packing; Machines opens a step (Washers / Dryers) then the Machines list for that type
  (`/laundry-app/{staffId}/machines`, `/machines/list?type=…`); Deliveries stays a placeholder
- [ ] Batches: more statuses for batches waiting before their next step (James will explain)
- [x] **Booking In** flow (James, 2026-12-04), the first of the app's own flows: step 1 `/laundry-app/{staffId}/booking-in`
  (Back, New Order placeholder, tiles of Scheduled work orders, oldest first, search); steps 2–3
  `/booking-in/{orderId}` (details card: client, job, WO number, pickup/delivery, address, due, expected items;
  2: Bags and Items counters, at least one, Confirm Booking; 3: due date, optional, quick buttons or a date, Mark as
  received). Saved only at Mark as received: status Received, date received, counts, due date and `receivedBy`
  (the staff member; shown on the admin work order). Then back to the Booking In list. Collection trips are left
  alone for now (James)
- [x] Booking In → **New Order** (James, 2026-12-04): 1 `/booking-in/new` active clients (New Client placeholder);
  2 `/new/{clientId}` the client's jobs, not Inactive (New Job placeholder); 3 `/new/{clientId}/{jobId}` New work
  order or Clone (placeholder); 4–7 `…/order` wizard: how it arrives (Drop-off now, Scheduled drop-off (new
  arrival choice, no trip), Arrange pickup), due date (required, usual turnaround filled in) + Client collects / We
  deliver, counts and Mark as received (Drop-off now only), check and Create Work Order. Saved only at the end:
  Drop-off now → Received with counts and `receivedBy`; others → Scheduled. Trips as the admin form. Back to the list
- [x] Booking In → New Order → **New Client** (James, 2026-12-04): `/booking-in/new-client` New client or New walk-in
  (placeholder); `/new-client/wizard` the admin Add client wizard's steps in the app style (type, name, contact,
  address, billing, Client Job (required here), contact person, role, review). Saved at Save client (client Active,
  job Pending, contact person), then straight to New Order step 3 for the new job (skips choosing a job)
- [x] Booking In → New Client → **New walk-in** (James, 2026-12-04): `/new-client/walk-in` name (required) and phone,
  adds the client and its General job (as the admin walk-in), then the New Order wizard at step 5 with Drop-off now
  chosen (`…/order?arrival=drop-off`)
- [x] Booking In → New Order → (client) → **New Job** (James, 2026-12-04): `/new/{clientId}/new-job` name and type
  (required, the wizard's Client Job step, shared `JobFields`), saved Pending, then New Order step 3 for it
- [x] Booking In → New Order → **Clone** (James, 2026-12-04): greyed out when the job has no finished work orders;
  `/new/{clientId}/{jobId}/clone` the job's finished work orders (Ready, Out for delivery, Collected, Delivered), newest first (batch count, status); choosing one runs the New
  Order wizard (`…/order?copy={id}`, "copy of WO-…", timing warnings at the due date, "Copies" on the check step);
  after creating, its batches are copied (admin copyFrom: same batches, last time's counts as expected items)
- [x] Booking In → **arrival day** on the tiles (James, 2026-12-04): Pickup {day} from the planned collection trip, or
  Drop-off {day} from the work order's new arrivalDate; sorted soonest first. New Order asks the day after Arrange pickup
  or Scheduled drop-off (it becomes the collection trip's date; the usual due date counts from it).
- [x] Booking In → step 4 **bag labels** (James, 2026-12-04): after Mark as received, the intake bag labels (Intake
  bag label default design) to Print all / Print selected, then Done. Skipped when no bags were counted. New Order
  (Drop-off now) has the same step 8 after Create Work Order (labels need the WO number); shared BagLabels in Parts.tsx
- [x] Dashboard (James, 2026-12-04): Deliveries renamed Logistics (placeholder) and moved after Packing; Treatment
  (batches ?status=treatment) before Machines; Outsourcing (batches ?status=at-vendor) after Logistics
- [x] **Inspection**, start a new order (James, 2026-12-04): 1 `/laundry-app/{staffId}/inspection` Start a new order
  (Received) or Continue an order (Processing, placeholder); 2 `/inspection/new` Received work orders, soonest due
  first; 3–4 `/inspection/new/{orderId}` order card with the job's standing instructions and the batch list; Add batch is
  its own steps (name with suggestions → colour → bags, then Add another or Continue; no net / tag in the app,
  James); one per bag for jobs that keep bags separate; check and Create batches.
  Saved at the end with the admin batch code: batches at Sorting, the order Processing. Then back to Inspection
- [x] Inspection → **Continue an order** (James, 2026-12-04): `/inspection/continue` Processing work orders that still
  have batches at Sorting (worked out from the batches, no flag: one query on batch status), soonest due first, with
  "N to sort"; `/inspection/continue/{orderId}` order card, the batches to sort, how many already sorted, Add batch
  (shared BatchSteps; saved straight away at Sorting, then Add another or Continue)
- [x] Inspection → a batch's **items** (James, 2026-12-04): `/inspection/continue/{orderId}/batch/{batchId}` order card,
  expected vs counted across the order's batches (clone / quote orders), the item lines (change / remove), Add item
  (category → item → size if more than one → quantity → services, usual ones ticked and changeable; no group), each
  line saved straight away so staff can stop and come back; Confirm counted moves the batch to Counted. New orders go
  straight on to their batches after Create batches
- [x] Inspection → Continue an order lists every Processing order: Still being sorted, then Sorted, still processing
  (James, 2026-12-04)
- [x] Inspection: Show sorted batches on the order page; a counted batch's items can be corrected (no Confirm counted)
- [x] Laundry app **menu** in groups (James, 2026-12-05): Dashboard; Work (Booking In, Inspection); Admin (Clients, Client
      Jobs, Work Orders, Batches). Phone bar pins Dashboard, Booking In, Inspection. Machines, Treatment… added once worked on
- [x] Laundry app **Timeclock** (James, 2026-12-06): `/laundry-app/{staffId}/timeclock`, one page with Back: the staff
      member's timeclock above their month of hours; no one to pick (the app's staff member). Menu: under Dashboard.
      Admin Timeclock and Hours unchanged. Dashboard: a Timeclock button in its own section under the welcome, with
      today's status and times
- [x] Dashboard **Work buttons only while Working** (James, 2026-12-06): greyed out before Start, on a break and after
      Stop, with a hint saying what to tap; the Admin buttons always open. Menu Work links (sidebar, phone bar, More;
      `needsWork`, `WorkNavLink`): when not working, a popup with Open Timeclock. Page addresses typed in aren't locked
- [x] Dashboard **welcome line** (James, 2026-12-06): not working → a Timeclock message (fixed); working → attention
      messages rotating every 12s (only counts above 0, most important first: long day 9h/10h, break after 4h, overdue,
      due today, drop-offs today, collections today, waiting for Inspection, treatment, washing/drying, ironing,
      packing, deliveries today, outsourcing overdue / due back / to send, machines out of service, unread messages),
      a friendly message after every 2. Work messages link to their page (collections and deliveries: no link until
      Logistics). Counts every 5 min while working, no new indexes (`welcome_service.ts`, `welcome_functions.ts`)
- [x] Laundry app **Messages** (James, 2026-12-06): Dashboard button after Timeclock (unread count), menu under
      Dashboard; list (unread first), conversation (reply), New topic / Message someone. Separate from the admin
      Messages: `app-conversations` between staff members, "you" = the staff member picked (James: the test app shows
      what they'd see; the standalone app will have private messages between its own users). Welcome line unread uses
      these. No Board, statuses, rename, delete or record links in the app
- [x] Rules for `app-conversations` deployed (2026-12-06, James OK'd)
- [x] Laundry app **records** in the app's style (James, 2026-12-06; `views/laundry-app/records`): Clients (all,
      by status) → a client's Client Jobs (all, by status) → a job's Work Orders (by status, handed over last) → an
      order's Batches (no links). The address follows the way taken, so Back is one step up. Menu: Client Jobs = every
      job not Inactive, Work Orders = active, Batches = active (`batchService.getActive`, one status query); the
      Dashboard's Treatment, Ironing, Packing, Outsourcing use `batches?status=`. Search on every list
- [x] Records → **Clients** (James, 2026-12-06): Active and Prospect only (no Suspended / Inactive). Add client →
      `clients/new`, the Booking In New Client wizard with `from="clients"`: Client Job optional (none = Prospect),
      then a "client added" screen: New work order (Booking In New Order step 3) or Add a Client Job, and Open the
      client. A client's jobs: Add a job (`clients/{id}/new-job`, NewJobForm `from="clients"`, then the job's work
      orders). A job's work orders: New work order (Booking In New Order step 3)
- [x] Records → a **Scheduled** work order opens in Booking In step 2 (`booking-in/{orderId}`; James, 2026-12-06).
      An order's batches page has a button instead of a wizard: Received (no batches yet) → Add batches
      (`inspection/new/{id}`, Inspection step 3); later, until handed over → Add batches (`inspection/continue/{id}`);
      Scheduled → Book it in
- [x] Records → Batches: a batch at **Sorting** opens Inspection's item count
      (`inspection/continue/{orderId}/batch/{batchId}`; James, 2026-12-06)
- [ ] Later: the other batch statuses open their own sections (Washing, Drying, Treatment…)
- [ ] Correcting a count after Inspection: later from Washing and Drying (James, 2026-12-04: they'll have their own
      options to adjust counts)
- [x] Inspection → **Split items off** (James, 2026-12-04): after Confirm counted ("B1 counted": Split items off / Done)
  and on any counted batch. Steps: why (Stain treatment, Outsourcing, Hang drying, Other) → how many of each item
  (counters up to the line's quantity) → check, with an optional name. The admin split code: a sub-batch B1.1… in one
  transaction; Stain treatment starts at Treatment (that's sending items for treatment). Then Split more / Done
- [x] Batch statuses **To vendor** and **Split** (James, 2026-12-07): an Outsourcing sub-batch starts at To vendor
      (before At vendor); a main batch with every item split off is Split (not active, not counted for the order's
      status), back to Counted when items return or are added. Cards show the split ("1 split to B7.1" /
      "Outsourcing · from B7"), a main batch's item count includes its sub-batches, and its count page lists the
      split items read only with the sub-batch they're in (tap: opens it)
- [x] Inspection step 1 → **Counted** (`inspection/counted`: counted batches grouped by work order, soonest due first)
      and **Outsourcing** (`inspection/to-vendor`: To vendor batches, one list with the work order on each card), with
      counts on the buttons (James, 2026-12-07). A batch opens its item count page
- [x] **Send to vendor** (James, 2026-12-07): on a To vendor batch's count page (no Add item / Add a set / Split there:
      items only come from the main batch). SendSteps: vendor → services → going out → when (now / a day) → coming
      back + expected back → check + their reference. Now: record created and sent (batch At vendor); later: record
      To send with `goingOutDate` (new field), and Confirm collected / delivered sends it. At vendor: items locked
- [x] Service Done by: **Turnaround (days)** (`vendorTurnaroundDays`), shown on the service and vendor pages. Send
      to vendor (app and the admin batch's form): no Suppliers, only the vendor's services (default vendor or priced),
      expected back from their turnaround (longest) else the vendor's. Admin form: Going out on day, shown on the card
      while To send (James, 2026-12-07)
- [ ] Later: show the planned going-out day on the app's Outsourcing list; cancel or change
      a record that's still To send from the app; coming back (returned, checked) in the app; logistics
      (our deliveries and collections)
- [x] **Washing** (James, 2026-12-07): Dashboard Washing (Drying a placeholder) and menu link. Washing step 1: Counted
      (by work order) and Machines (placeholder). A Counted batch: Split batch (SplitSteps) or Add to washing queue
      (QueueSteps: machine → cycle → loads → recipe → products → check). Statuses **Wash queue** / **Dry queue**;
      `batch.queue` (machine, program, recipe, products, loads, queued at / by) cleared when a step starts. Admin
      batch History: the queue, Start wash (StepForm filled from the queue), Take out of queue
- [x] Washing → **Machines** (James, 2026-12-08): each washer with its running step and queue (`queue.position`);
      up / down, move to another washer (end of its queue), Start (top of the queue, from its saved queue, the
      staff member as operator), Finish
- [ ] The dry queue; what follows a finished wash
- [ ] Batches split before 2026-12-07 keep their old statuses (e.g. B7 Counted with no items, B7.1 Counted) unless
      fixed by hand or a one-off script
- [ ] Treatment section (later, James): what happens to the Treatment sub-batches; outsourcing records for
      Outsourcing sub-batches are still made in the admin
- Inside an app the menu (sidebar and phone) shows the app's links instead of the admin ones. Bubbles LIMS stays at
  the top (the way back to admin); My Profile, Messages and Sign Out stay at the bottom
- The id in the address is who the app is for: when the apps get their own logins, a client or staff login will be
  locked to its own id and the picker skipped. Until then anyone signed in can view as anyone (demo)

- [x] Shared touch frame for the apps (`components/apps/Touch.tsx`: AppPage, TouchGrid, TouchCard), pickers, dashboards
- [x] Menu switches by address (`appNavigation.ts`; sidebar `AppMenu`, phone bottom bar: Home + the app's links + More)
- [ ] Note: the laundry app's Work Orders and Batches are the admin lists, so opening an order or batch goes to its
      admin page (and the admin menu) until the touch versions are built

### Client app: Claude's ideas (2026-12-04, to go through with James)
Placeholders on the client dashboard ("Soon"), thinking as a client (a villa company, hotel or holiday let):
- **My laundry**: Book a Pickup (choose a day, rough bag count, note: makes a Scheduled work order for us to
  confirm); Where's My Laundry? (each open order's live stage: collected, washing, packing, ready, out for delivery,
  without our internal detail); Deliveries (what's coming back and when, with bag counts); Regular Collections (their
  weekly pickup days, skip a week or add an extra); Report a Problem (missing, damaged or stained item, with a photo,
  linked to the order)
- **My business with us**: Client Jobs (their properties / jobs and each one's orders); Linen With Us (what we're
  holding for them by item, for clients whose linen we store or rent); Reports (kilos, items and spend by month and
  by property, downloadable for their own books or owners); Prices (their services and agreed prices)
- **Money**: Invoices & Payments (see and download invoices, what's due, pay by card or see bank details);
  Quotes (review and accept quotes online)
- **Talk to us and settings**: Messages (a conversation with the laundry, like ours, about an order or anything);
  Team (their staff who can book pickups or see invoices: e.g. a housekeeper books, an accountant sees invoices);
  Notifications (choose what we tell them: collected, ready, out for delivery, invoice issued)
- Later thoughts: language (English / Spanish), stained-item photos with "wash again or bin?" decisions, ratings
