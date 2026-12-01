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
- [ ] Optional: import the timer's JSON export so existing timings aren't lost

## Phase 4 – Quicker counting: auto-complete on the item line form *(James, 2026-11-19)*
- [ ] Category filter above the item list, remembered while adding several lines (starts on the batch's main category);
      a search box on the item list
- [ ] Size chosen for you: the only size; else the size last used in this batch; else standard → single → medium
- [ ] Quantity starts at 1, with − / + buttons
- [ ] Per-item services: only the ones the item has prices for, its default process ticked (fits the pricing review)
- [ ] "Add and next": saves the line and keeps the form open with category, size and group remembered

## Phase 5 – Label designs by job type *(idea, James 2026-12-01; to think about later)*
- [ ] Link label designs to Client Job types, so each job type has its own default design (e.g. General uses the
      simple design; a motor yacht with separate cabins uses one with more data)
- [ ] The batch still lets you change the design; the job type's default just saves time
- [ ] To decide: which label kinds (package only, or intake bags and stained too); where it's set (on the label design,
      or in Setup per job type); how it fits with each kind's Default
