# Bubbles LIMS – Workflow Tasks

Building the laundry workflow described in [workflow.md](workflow.md). That document is the spec: when a decision
changes, update it there as well as here.

Work one phase at a time. Finish and test a phase before starting the next. Phases are ordered so each one only
needs what the earlier ones built: setup lists first, then the work order in the order the laundry runs it, then money.

The previous checklist is in [ReworkTasks.md](ReworkTasks.md). Its open "Later" items are carried over at the bottom.

---

## Phase 0 – Prep
- [x] `workflow` branch
- [x] Commit `workflow.md`, `Tasks.md` and `ReworkTasks.md`
- [x] Existing work orders and basic Batch records cleared (James)
- [x] Firebase Storage activated (James); storage rules still to write, in Phase 12 with issue photos

## Phase 1 – Setup lists
Things other records point to, so they come first. All edited in the app, nothing hard-coded.

**Equipment**
Decisions (2026-11-14): types are a fixed list in code (washer, dryer, roller iron, hand iron, other); each machine
lists its programs (name + approx minutes); only *available* / *out of service* is stored, *in use* will come from
runs; extras: make, model, capacity in kg, notes. No recommended load (James, 2026-11-14).
- [x] `Equipment` (`equipment`): name, type, status, make, model, capacity in loads, capacity in kg, programs, notes
- [x] Equipment section under Setup: list with search and type/status filters, add; page with Details (including
      capacity, hidden for irons), Programs, Notes, Record; Copy (for identical machines); delete with confirmation
- [x] `equipment` added to `firestore.rules` and Settings → Data export
- [x] Rules deployed and tested in the app (James)
- [x] Automated checks with the test accounts (add, edit, clear capacity, programs, copy, delete, owner and manager,
      signed-out refused): 24/24 pass
- [ ] Later (Phase 5): protect equipment used by process steps from deletion

**Products and wash programs**
Decisions (2026-11-14): a wash program is our own recipe, not tied to a machine (at a run the operator picks the
machine, its program and the recipe); each product line has an optional amount; the default is set on the program by
item category, one program per category; products get brand, supplier and notes.
- [x] `Product` (`products`): name, type (detergent, softener, bleach, stain remover, waterproofing, other), status,
      brand, supplier, notes
- [x] `WashProgram` (`wash-programs`): name, status, cycle, temperature, spin, approx minutes, products (+ amount),
      default for item categories, notes; `productIds` kept in step for searching
- [x] Products section: list with search and type/status filters; page with Details, Notes, Wash programs that use it;
      can't be deleted while a wash program uses it
- [x] Wash Programs section: list with search and default-for/status filters; page with Details, Products, Default for
      (categories taken by another program are shown and locked), Notes; Copy (not the defaults); delete
- [x] Shared `NotesForm` (`components/forms`), now used by Equipment too
- [x] Rules deployed (adds `products`, `wash-programs`)
- [x] Automated checks with the test accounts (product delete block, one default per category, `productIds` in step,
      copy, owner and manager, signed-out refused): 25/25 pass
- [ ] Later (Phase 2): Client Job override of the wash program; then protect programs in use from deletion

**Vendors**
Decisions (2026-11-15): slim core (name, type, active/inactive, contact, address, notes) plus NIF, usual logistics,
usual turnaround and usual payment method; product suppliers stay free text until stock and reordering.
- [x] `Vendor` (`vendors`) replaces the old sketch (also removed the unused `VendorService` and `OutsourcedJob`):
      name, type (carpet cleaner, dry cleaner, alterations & repair, specialist cleaner, supplier, other), status,
      NIF, contact person, phone, email, address, going out (vendor collects / we deliver), coming back (vendor
      delivers / we collect), turnaround days, payment method (cash, card, transfer), notes
- [x] Vendors section under Setup: list with search and type/status filters, call/email/WhatsApp from the card; page
      with Details, Contact, Usual arrangements, Notes, Record; delete with confirmation
- [x] Rules deployed (adds `vendors`); added to Settings → Data export
- [x] Automated checks with the test accounts (save, contact, arrangements set and cleared, owner and manager,
      signed-out refused): 15/15 pass
- [ ] Later: services that use the vendor shown on its page (next task); protect vendors in use from deletion

**Catalogue additions**
Decisions (2026-11-15): an item's default services are their own ordered list (not ticks on its prices; any active
service, prices still fall back to the service default); drying is tumble / hang / not dried here; services are
in-house or outsourced, with an optional default vendor; Claude proposes defaults for the existing items for review.
- [x] `CatalogItem`: `defaultServiceIds` (ordered) and `drying`; "Default process" section on the item page (pick,
      reorder, remove), shown on the item card; copied with Copy
- [x] `Service`: `provider` (missing = in-house) and `defaultVendorId`; "Done by" section on the service page,
      "Outsourced" badge on the card; service page lists items with it in their default process
- [x] Vendor page lists the services that use it; a vendor can't be deleted while a service uses it
- [x] A service can't be deleted while an item has it in its default process
- [x] Automated checks with the test accounts (process order, drying, provider/vendor set and cleared, both delete
      blocks, old services count as in-house, owner and manager): 16/16 pass
- [x] Default process for the existing items: James will enter them by hand while testing (proposal shown 2026-11-15)

**Finish**
- [x] Rules for the new collections, deployed (`equipment`, `products`, `wash-programs`, `vendors`)
- [x] Automated checks with the test accounts: 80/80 pass across the four parts
- [x] Phase 1 review (2026-11-15): full lint and production build pass; README data model, delete protection and
      project structure brought up to date; stale "not deployed" comment in `firestore.rules` fixed
- [x] Tidy-up (no change in behaviour): shared `labelFrom`, number helpers and `plural` in `shared_functions.ts`;
      `SectionFormProps` in `ui/Form.tsx` (was in 9 forms); `useSectionEditing` hook for the section pencil buttons
      (was in 10 pages); `<NotSet />` (was 17 copies). Lint, type-check and all 80 checks pass afterwards
- [ ] Enter today's machines, products, programs, vendors and item defaults through the app (James, while testing)
- [ ] Later: the app file is now 842 KB (was 730 KB); lazy-loaded routes (in Later) are getting more worthwhile

## Phase 2 – Clients and Client Jobs: standing instructions
Built in four parts, each committed separately: notes, vendor contacts, standing instructions, billing and walk-ins.
- [x] `ClientJob`: usual turnaround, inspection level (basic · standard · detailed), keep bags separate,
      wash program overrides, packing style, instructions, notes (details below)
- [ ] `ClientJob` delivery zone: Phase 9, once zones exist
- [x] `Client`: payment terms (on receipt · fixed date), invoice email (details below)
- [x] Walk-ins: quick add (name + phone, type *individual*) with an automatic **General** Client Job (details below)
- [x] Standing instructions panel (`StandingInstructionsView`, shared, shown later at the top of every batch)
- [x] Note: James's Sidebar tidy (tighter spacing, logo removed) went into the "Vendor contacts" commit by accident;
      kept as it is (2026-11-15)

**Notes as a list** (James, 2026-11-15) – do first in this phase
Decisions (2026-11-15): stored as a list inside the record (not separate documents), so "author, manager or owner"
is checked by the app, not the security rules; deleted notes are gone for good (after a confirm); existing Client Job
notes become the first note.
- [x] Shared `Note` type (`types/note_interface.ts`): id, text, createdBy, createdAt, updatedBy/updatedAt; records
      hold `notes: Note[]`
- [x] Every add, edit and delete is a transaction (`services/firebase/notes.ts`), so two people never overwrite each
      other (tested: 5 notes saved at the same moment, none lost)
- [x] Edit/delete only by the note's author, a manager or an owner: buttons hidden for others, and checked again in
      the service
- [x] Shared `NotesSection` (`components/notes/`): newest first, add / edit / delete, "edited by … when"; replaces
      `NotesForm` on equipment, products, wash programs, vendors and client jobs; list cards show the latest note
- [x] Old plain-text notes still read correctly (`asNoteList`) and are converted the first time a note is changed
- [x] New Client Job form no longer has a notes box (notes are added on its page); Copy no longer copies notes
- [x] Notes on Clients and Contacts
- [x] Automated checks with the test accounts: 16/16 pass
- [x] One-off conversion of the 9 records still holding a text (8 empty → empty list; MY Serenity "Crew laundry
      Mondays and Thursdays." → first note, by "Unknown" as the job predates createdBy). Backup taken first; a second
      dry run found nothing left. Consider moving MY Serenity's note into its standing instructions later
- [x] Client Job standing instructions stay one agreed text, separate from the notes list

**Standing instructions** (2026-11-15)
Decisions: wash program overrides per item category; packing style and instructions are separate texts; new jobs
start with Standard inspection, 4-day turnaround, bags not separate.
- [x] `ClientJob`: turnaroundDays, inspectionLevel (basic / standard / detailed), keepBagsSeparate, packingStyle,
      instructions, washProgramOverrides (category → program; `washProgramIds` kept in step)
- [x] New jobs get `NEW_CLIENT_JOB_DEFAULTS` in `clientJobService.create` (from the Client Jobs list and the Client page)
- [x] Client Job page: "Standing instructions" and "Wash program overrides" sections; card shows the summary and
      instructions. `StandingInstructionsView` is shared, ready for the top of every batch (Phase 4)
- [x] A wash program can't be deleted while a Client Job overrides with it; its page lists those jobs
- [x] Automated checks with the test accounts: 11/11 pass
- [ ] The 3 existing jobs (Villa Sol, Villa Del Mar, MY Serenity) show "Not set" until filled in (James)

**Billing and walk-ins** (2026-11-15)
Decisions: fixed-date clients pay on a day of the month (1st–28th or last day); invoice email is its own field,
falling back to the Billing contact's email, then the client's email; walk-in quick add on the Clients list; the
automatic job uses a new job type "General" (🧺).
- [x] `Client`: paymentTerms (on-receipt / fixed-date; missing = on receipt), paymentDay, invoiceEmail; new clients
      get `NEW_CLIENT_DEFAULTS` in `clientService.create`
- [x] Client page: "Billing" section showing the terms and where invoices actually go (and why)
- [x] Clients list: "Quick add walk-in" (name + phone) → Individual client, pays on receipt, plus a "General" Client
      Job with the standard standing instructions, both saved together in one batch (`clientService.quickAddWalkIn`)
- [x] Automated checks with the test accounts: 19/19 pass
- [x] Phase 3: the New Work Order form uses the same quick add ("New walk-in")

**Phase 2 review** (2026-11-15)
- [x] Production build, full lint and type-check pass; app cache 1,323 KB (1,306 KB after Phase 1)
- [x] Tidy-up: the email check copied in 6 forms is now the shared `isValidEmail()`
- [x] README (data model, delete protection, helpers) and workflow.md brought up to date during the phase
- [x] All Phase 1 and 2 test scripts rerun: 142/142 pass, nothing left behind

**Vendor contacts** (James, 2026-11-15)
Decision (2026-11-15): vendor contacts get their own shorter role list: Primary, Accounts, Driver, Other.
- [x] Contacts can link to a vendor: `vendorId` next to `clientId`, one or the other (`contactLink()` sets one and
      clears the other); the contact's type follows from which is set
- [x] Contacts list: "Linked to" filter (not linked, any client, any vendor, or one of them); cards show the client or
      vendor. New contact and the contact page's "Linked to" section: nobody / client / vendor → which → role
- [x] Shared `LinkedContactsSection` on the Client and Vendor pages (link existing, new, change role, unlink);
      replaces the client-only Contacts section
- [x] Vendor's "contact person" removed (Eroski's was empty); its "Contact info" keeps the company phone, email, address
- [x] Deleting a vendor unlinks its contacts, like clients
- [x] Automated checks with the test accounts: 16/16 pass

## Phase 3 – Work orders and the New Work Order form
Decisions (James, 2026-11-16):
- One form at the top of the Work Orders list rather than a step-by-step wizard.
- The due date is a day only (no time); exact times will belong to collection and delivery trips.
- Logistics is just the choice for now (none · collection · delivery · both). Trip dates, slots and addresses will
  get their own `logistics` collection later.
- The Services tick list and the Items count stay on the work order until Phases 4 and 8 replace them.

- [x] `WorkOrder`: `dueDate` required ("2026-11-20"), new statuses (scheduled → received → processing → ready →
      out for delivery → delivered, or ready → collected), `logistics`, `dateReady` and `dateHandedOver` recorded
      automatically. `dateRequired`, `dateComplete` and the old statuses are gone (work order data had been cleared)
- [x] New Work Order form: "Drop-off now" or "Arrange pickup" (starts Received or Scheduled); existing client + job,
      or a new walk-in (name + phone, gets the "General" job); due date; bags (required for a drop-off); "Client
      collects" or "We deliver". The two questions give the logistics. A client with one job gets it chosen
- [x] Due date pre-filled from the Client Job's usual turnaround (4 days if not set), changed freely
- [x] Each order follows its own steps: pickups start Scheduled, deliveries go Out for delivery → Delivered, the rest
      are Collected. "Mark as …" moves to the next step; the status can still be set by hand
- [x] Bag labels on screen ("Villa Sol 1/3"; a walk-in's use the client's name); search finds them. Printing comes
      with Phase 6
- Dashboard: built with real data, then put back to sample data until there's enough test data (James,
  2026-11-16). Moved to the Dashboard phase
- [x] Client Job page: Work Orders section, active ones (not handed back) shown by default, with a status filter;
      the same list on the Client page across all its jobs. + opens the form with the client and job chosen
- [x] Lists: status filter gains "Active" and "Handed back"; cards show the due date with an overdue / today /
      tomorrow badge, and the logistics
- [x] Automated checks with the test accounts: 27/27 pass (test orders used work order numbers; the counter isn't
      reset)
- Later: "From a quote" (Phase 8) and "Copy a previous work order" (Phase 4) starting points; timing warnings for
  hang-dry or outsourced items (Phase 5/7)

## Phase 4 – Batches, counting and inspection
Decisions (James, 2026-11-16):
- Built in four parts, each tested and committed: 4a batches, item lines and batch services; 4b sub-batches;
  4c issues with photos; 4d expected vs counted and Copy a previous work order.
- Batches are their own collection (`batches`, with `workOrderId`); item lines are a list inside the batch.
- Services split automatically by unit: a service with a per-load / per-kg (or per-batch) price goes on the batch,
  and its quantity follows the batch's loads or kg; per-item-only services go on each item line. Staff can change any.
- The work order follows its batches: the first batch moves Received → Processing; every batch Ready → Ready; a
  batch going back moves a Ready order back to Processing. Collected / delivered stays manual.
- No batch type: the batch shows the item categories it holds. Colour: Whites, Lights, Colours, Darks, Mixed.
- Batches are numbered within the work order (B1, B2…) and named by staff, with suggestions.

Batch services (James, 2026-11-15): e.g. Master Bedroom = 1 load Wash & Dry + ironing per item; Twin = 2 loads
Wash & Dry + ironing per item; Bathroom = 3 loads Wash, Dry & Fold.

**4a – Batches, item lines and batch services**
- [x] New `Batch` type (the old sketch replaced): work order, client and job (copied), number, name, status, colour,
      bags it came from, loads, weight, net/tag, item lines, batch services, notes. Status: sorting → counted →
      washing → drying → ironing → packing → ready (moved by hand until Phase 5)
- [x] Batch number from the work order (`lastBatchNumber`) in the same transaction; numbers aren't reused
- [x] Item lines: item, size, quantity, group (room), per-item services. Each add / change / remove is a transaction,
      so two people counting at once don't overwrite each other. Adding a line fills in its per-item services and
      adds the item's batch services (if the batch hasn't got them) from the item's default process
- [x] Work order page: Batches section (add a batch, then go to it); "one batch per bag" button when the Client Job
      keeps bags separate
- [x] Batch page: standing instructions at the top, status with "Mark as …", details (name, colour, bags, tag),
      size and batch services, items grouped by room, notes
- [x] Batches list (replaces the basic Batches section): active ones by default, search, status filter
- [x] Delete protection: work orders with batches, items in batches, services in batches
- [x] Automated checks with the test accounts: 33/33 pass

**4b – Sub-batches**
Decisions (James, 2026-11-16): a sub-batch can be split again (e.g. 4 items in stain treatment, 2 need a second
round). The new one is a sibling: it still belongs to the main batch (one level) and records "split from B1.1".
Rejoined sub-batches are kept as history. A sub-batch has a reason (Stain treatment, Hang drying, Outsourcing, Other)
that fills in its name. Items are moved by choosing how many of each line.
- [x] `Batch`: `parentBatchId`, `subNumber` (B1.1, B1.2), `splitFromId`, `reason`; main batches keep `lastSubNumber`;
      new status Rejoined
- [x] Split off (from a main batch or a sub-batch) and return items (all or some), each one transaction: quantities
      come off one side and go on the other, so the counts always add up. Returned items join their old line (same
      item, size, group). A sub-batch with nothing left becomes Rejoined
- [x] The work order ignores rejoined sub-batches; a main batch can be Ready while a sub-batch is still away, and the
      work order waits for both
- [x] Batch page: Sub-batches section on a main batch (split items off), "items away in sub-batches"; on a sub-batch:
      reason, main batch, split from, Return items / Split off items. Work order page: sub-batches indented under
      their batch, rejoined ones faded
- [x] Delete protection: a main batch with sub-batches; a sub-batch still holding items
- [x] Automated checks with the test accounts (James's example end to end): 26/26 pass; 4a's 33/33 still pass

**4c – Issues** → moved to Phase 12 (James, 2026-11-16: photos aren't needed yet)

**4d – Expected vs counted and Copy a previous work order**
Decisions (James, 2026-11-16): the expected list lives on the work order and is compared with the totals across all
its batches and sub-batches (however they're grouped). Copy makes the same batches with last time's quantities to
confirm, and sets the expected list from them. Started from the New Work Order form, or from a work order with no
batches.
- [x] `WorkOrder`: `expectedItems` (item, size, quantity) and `copiedFromId`
- [x] Copy (one transaction): the previous order's main batches with name, colour, loads, services and item lines.
      Items that were away in sub-batches are included, so nothing's missing. Bags, weight and tag start empty;
      status Sorting. Only onto an order with no batches
- [x] New Work Order form: "Start from" lists the Client Job's previous orders once the job is chosen; work order
      page: "Copy batches from a previous order" while it has no batches
- [x] Work order page: Expected vs counted (per item and size: OK, −1, +1, not counted; totals), with a link to the
      order it came from; the expected list can be cleared. A quote will fill it in Phase 8
- [x] Automated checks with the test accounts: 15/15 pass

**Equipment program settings** (James, 2026-11-17, before Phase 5)
Decision: washer programs get °C and spin; dryers, irons and other get °C or a heat level (Low, Medium, High), and no
spin.
- [x] `EquipmentProgram`: `temperature`, `heatLevel`, `spin` (optional; older programs have none)
- [x] Programs form shows the fields for the machine's type; lists show "60 °C · 1400 rpm · about 55 min" / "Low heat"
- [x] Automated checks: 9/9 pass
- Phase 5b: a wash step suggests the machine program used last time with the recipe (wash recipes no longer hold °C
  and spin, James 2026-11-17)

## Phase 5 – Washing, drying and ironing
Decisions (James, 2026-11-17):
- Built in four parts, each tested and committed: 5a process steps; 5b machines at a glance and suggestions; 5c drying
  and hang drying; 5d treatment loop and statuses. 5a keeps to the data and simple forms; James has ideas for a
  process wizard to build on top later.
- A step is started (machine running) and then finished; it can also be logged afterwards with both times.
- Starting a step moves its batches: wash → Washing, dry / hang dry → Drying, iron → Ironing, treatment → the new
  Treatment status. Staff can still set the status by hand.
- Who did it: the signed-in person by default, any member of staff can be chosen.

**5a – Process steps**
- [x] `process-steps` collection (rules deployed): type (wash, dry, hang dry, iron, treatment), equipment (one or
      more), machine program (by name), wash program, products used + amount, batches with net / tag, who, started,
      expected end (from the program's minutes), finished, note. `batchIds` and `productIds` kept automatically
- [x] Batch status Treatment (a side step: Counted or Treatment → Washing)
- [x] Batch page: History section, running steps first ("since 09:10 · ends about 10:05", Finish), then newest first
      with machine, programs, products, other batches in the step (linked) and time taken; buttons to start a Wash,
      Dry, Hang dry, Iron or Treatment; steps can be edited or deleted
- [x] Step form: machine of the right type (washer / dryer; irons several), the machine's programs with their
      settings, wash program (fills in its products), products, batches (this one + any other active batch, each
      with a net / tag), who, started, "already finished" for logging afterwards, note
- [x] Starting a step moves its batches, and each work order follows (a re-wash moves a Ready order back)
- [x] Delete protection: equipment, wash programs, products and batches used by process steps
- [x] Data export includes process steps
- [x] Automated checks with the test accounts: 25/25 pass; Phase 4 and equipment / washing checks still pass

**Wash programs become wash recipes** (James, 2026-11-17)
Decision: machine settings are kept in one place, the machine's own programs. A wash recipe is just products and
amounts (plus defaults, overrides and notes). Shown as "Wash Recipes"; stored in `wash-programs` as before.
- [x] `WashProgram`: cycle, temperature, spin and minutes removed; forms, pages, lists, the menu and messages say
      "wash recipe"
- [x] The existing record (Rapid 01) had cycle Rapid, 40 °C, 1000 rpm, 23 min removed; backup in the scratchpad
      (`recipes-cleanup/backup-before-cleanup.json`)
- [x] Wash step: "Wash recipe" fills in its products; the expected end comes from the machine program only
- [x] Washing, process step and standing instruction checks updated and passing (24/24, 25/25, 11/11)
- [x] Amounts with units (James, 2026-11-18): every product amount is a number + unit (ml, g, capsules). Each product
      has a usual unit, filled in when it's added to a recipe or a step (changeable there). A recipe's amounts are per
      load; a wash step fills in recipe × the loads of its batches until the products are changed by hand. One shared
      product / amount / unit editor for recipes and steps. Existing data converted after a backup
      (`amounts-convert/backup-before-convert.json`): Oxi Blanco ml, Detergent Capsules capsules; Standard Colors 1
      capsule, Standard Light Oxi 10 ml + 1 capsule. Checks: washing 28/28, process steps 25/25
- [x] Products can be copied, like equipment and wash recipes (James, 2026-11-17): Copy on the product page opens its
      details (name + " (copy)") to change, notes aren't copied

**5b – Machines at a glance and suggestions**
Decisions (James, 2026-11-18): a new Machines page (live); the step form starts filled in with suggestions the
operator can change; starting on a machine that's still running warns and offers to finish the old step.
- [x] Machines page (Work menu): every machine by type, Free / Running / Overrunning / Out of service, what's in it
      (batch links, nets), who, "ends 10:05 (in 12 min)" / "overrunning by 5 min", Finish. Live: it listens to the
      running steps, so starts and finishes on other phones show by themselves; countdowns tick every minute
- [x] Equipment list and machine page show the same live status (and what's running, linked to Machines)
- [x] Step form suggestions (shown as "Suggested: …", changeable): the smallest free in-service machine that holds the
      batches' loads (else the biggest free one); the wash recipe for the batch's main item category (the Client Job's
      override first, else the category default); the machine program used last time with that recipe on that
      machine. Busy machines show "(in use until 10:05)" in the list
- [x] Busy machine: "Washer 1 is still running B1… Finish it now?" Yes finishes the old step at the new start time;
      No leaves it running. The new step starts either way
- [x] Automated checks: 19/19 pass (including the live listener seeing a step start and finish); 5a still 25/25

**5c – Drying and hang drying**
Decisions (James, 2026-11-18): dry steps record the loads dried per batch and the batch shows its progress; one
"Hang dry" button splits the items off and starts the hang dry step; hang drying is expected to take 1 or 2 days
(chosen); the timing warning shows on the work order and the batch (and the New Work Order form when copying).
- [x] Dry step: "Loads" per batch (filled in as what's left to dry; at least 1), saved on the step. Batch history
      shows "Dried 2 of 3 loads · 1 load to go" and each dry's loads. Suggested dryer is sized for the loads going in
- [x] Hang dry from a main batch: pick how many of each line (items set to Hang in the catalogue are filled in), "should
      be dry in 1 / 2 days", who. Makes a "Hang drying" sub-batch and starts its hang dry step; everything ticked =
      the batch itself hangs, no sub-batch. From a sub-batch, the Hang dry step form also asks 1 / 2 days
- [x] Machines page: Hang drying section (what's hanging, since when, dry by / should have been dry by, finish)
- [x] Timing warnings ("Might not be ready in time"): hang-dry items with the due day within 2 days; an outsourced
      service whose vendor's usual turnaround is longer than the days left (or, with no turnaround set, due within 2
      days). On the work order and batch pages, and in the New Work Order form when copying an order that had them.
      Nothing once the order is Ready
- [x] Automated checks: 17/17 pass; 5a 25/25 and 5b 19/19 still pass

**5d – Treatment loop**
Decisions (James, 2026-11-18): "waiting for treatment" is worked out and shown as a badge, not a stored status; a
shortcut sends stained items for treatment; marking a sub-batch Ready asks to return its items. Partly packed and
"stain cannot be removed" move to Phase 6 and Phase 12.
- [x] Waiting badge: a main batch with sub-batches still holding items and not Ready shows "Waiting for B1.1 Stain
      treatment (2 items)" on its page, and "Waiting" in the work order's batch list and the Batches list
- [x] Second inspection: while a batch is Drying, Ironing or Packing, "Found stains? Send items for treatment" opens
      the split form (Stain treatment). Stain-treatment sub-batches start at Treatment
- [x] Marking a sub-batch Ready asks "Return its items to B1 now?": Yes returns everything (Rejoined); No keeps them
      apart (e.g. a stain that couldn't be removed, packed separately)
- [x] Automated checks: the loop end to end 10/10; sub-batch checks updated (26/26); drying 17/17

## Phase 6 – Packaging and labels *(printing waits on the printer model and label size)*
Decisions (James, 2026-11-18): a Labels section now, printing later. Built in parts: 6a label designs; 6b package
lines and the labels to print. Three kinds of label: package, stain can't be removed, intake bag. One design per kind,
made of ordered lines (a field, or fixed text, with a size and bold).

**6a – Label designs**
- [x] `label-designs` collection (rules deployed), one record per kind (id = kind). A kind not saved yet uses its
      default (80 × 50 mm): package = Client : Client Job / Batch / PACKAGE; stain = the same + "STAIN CANNOT BE
      REMOVED"; intake bag = Client / BAG 1/3 / work order
- [x] Setup → Labels: the three kinds with their size and a to-scale preview (example data), "Default" until saved
- [x] Design page: width and height (20–200 mm), lines (field from the kind's list, or fixed text; small / medium /
      large; bold; move up / down; remove; add), live preview, "may not fit" warning, reset to default
- [x] Data export includes label designs
- [x] Automated checks: 13/13 pass
- [x] James, 2026-11-18: labels 80 × 40 mm for now (20% less tall; exact size to come), text centred across and down,
      each line light / regular / bold and black / red. Defaults: Client (small bold), Client Job (medium bold),
      Batch (medium light), Package (large bold); the stain label adds STAIN CANNOT BE REMOVED (medium bold red); the
      intake bag label: Client, Client Job, BAG 1/3 (large bold), work order (small light). Checks 15/15
- [x] Italic per line, and "Add space": a space block between any lines, small 2 mm / medium 4 mm / large 6 mm (in mm
      so it matches the printed label; James, 2026-11-18). Spaces move and delete like lines and count towards the
      "may not fit" warning; a design needs at least one line of text. Checks 18/18
- [x] Your own label designs (James, 2026-11-18): the three built-ins stay (edit and reset; not deleted or renamed);
      New label (name + kind; starts with the kind's main field at 80 × 40 mm) and Clone (any design, built-in or
      your own) make designs of your own, which can be renamed, edited and deleted. Each kind has one Default (the
      built-in until another is made default), used when printing unless another of the kind is picked; the default
      can't be deleted. Labels page grouped by kind with Default / Built-in badges, Make default, Clone, edit.
      Design pages are /labels/{id}. Checks 19/19
- [x] Vendor label (James, 2026-11-18): a fourth built-in kind, for laundry going out to a vendor (used by
      outsourcing, Phase 7). Built-in: LAVAFAST (our name, fixed text, large bold) / work order (large); fields
      include a new Vendor field (the vendor's name). James's "Vendor label" design moved from Intake bag to this
      kind. Checks 21/21

**6b – Package lines and labels**
Decisions (James, 2026-11-18): packing on the batch, all the order's labels on the work order; package lines in their
own collection (`packages`); a package line can be ticked "stain can't be removed" to use the stain label.
- [x] `packages` collection (rules deployed): work order, batch (+ client, job copied), description, quantity, stain
- [x] Batch page: Packing section: the Client Job's packing style, package lines (description × how many, Stain badge,
      edit, remove), add with descriptions used before suggested (most used first); "Show labels" previews each
      line's labels to scale with its copies, using the kind's default design (the stain design for stain lines)
- [x] Work order page: Labels section: intake bag labels (one per bag, "Villa Sol 1/3"), packages batch by batch
      (linked) with the total to hand over, and previews. A walk-in's labels show just the client name
- [x] Delete protection: batches with package lines. Data export includes packages
- [x] Automated checks: 16/16 pass
- [x] Bags on the work order (James, 2026-11-18): tap a bag label to see what was in it (items and amounts from the
      batches that came only from that bag, with a total; batches from several bags listed as shared, not split);
      "N items counted in the batches", and "Set the work order's items to N" when it differs. Batches not linked to
      a bag are listed. Checks 6/6
- [x] Merged bags (James, 2026-11-18): a batch made from several bags lists all its items under its first bag ("Includes
      bag 2/4"); the other bags say where they are ("listed with Woods 1/4", tap to open it). Every item shows once and
      the bag totals add up to the count. Checks 7/7 (James's Woods example)
- [x] Labels sized for the printer (James, 2026-11-19): Brother QL-810W, 62 × 29 mm; built-ins and the 3 saved
      designs resized (backup in the scratchpad, `labels-resize/backup-before-resize.json`), margin 2 mm; the stain label
      lost its batch line to fit. Red kept until checked. Labels checks 22/22
- [x] Logos and QR codes on labels (James, 2026-11-19): a design can show an image on the left (width in mm, the lines
      centred beside it; checked against the label height) and a Tiny text size (2.2 mm). Setup → Logos (upload PNG /
      JPEG / WebP under 2 MB; rename, new image, delete) and Setup → QR Codes (made from a typed address, e.g.
      lavafast.es → https://lavafast.es, saved as a 1024 px PNG; not linked to the app). Collections `logos` and
      `qr-codes`, images in Storage (`storage.rules`, staff only; the Storage service account was given the Firestore
      rules role so the rules can check /users). One in use by a design can't be deleted. Previews show images in black
      and white. James's "Package with logo" designs use the uploaded Lavafast logo. Checks 26/26 and labels 26/26
- [x] Marketing label (James, 2026-11-19): a fifth built-in kind for trying layouts with QR codes; fixed text and client
      fields only, not printed from anything yet (linked to marketing features later). Labels checks 27/27
- Next: printing (a print page sized 62 × 29 mm, one label per page, through the Brother driver; from a PC first,
  then try phones), from the batch and the work order;
  partly packed (from 5d)
- Partly packed (moved from 5d): complete sets packed while other items are away for treatment

## Phase 7 – Outsourcing
Decisions (James, 2026-11-19): four parts (7a record, 7b lists, 7c invoice + vendor prices, 7d vendor labels); one
record per batch or sub-batch sent out; a new batch status At vendor while it's out (then on to Packing); a
"Send to vendor" button on the batch, pre-filled from the service's default vendor and the vendor's arrangements.

**7a – The outsourcing record**
- [x] `outsourcing` collection (rules deployed): batch (+ work order, client, job copied), vendor, services, going out,
      coming back, status (to send → sent → returned → checked), sent / expected back / returned dates, their
      reference, items sent and returned, notes
- [x] Batch status At vendor (between Ironing and Packing; Ironing and At vendor both go on to Packing)
- [x] Batch page: Outsourcing section, shown when the batch has outsourced services (on the batch or its item lines),
      was split off for outsourcing, or has been out before. "Send to vendor" pre-fills the vendor (the service's
      default), what they do, going out / coming back and expected back (today + the vendor's turnaround)
- [x] Steps: "Mark as sent today" (batch → At vendor; the work order keeps waiting, and a main batch shows "Waiting
      for" its sub-batch), "It's back" with how many came back (a mismatch is flagged), "Checked: move the batch on"
      (batch → Packing). Overdue back is flagged. One open record per batch; an unsent one can be cancelled, a sent one
      is kept as history
- [x] Delete protection: vendors and batches with outsourcing records. Data export includes outsourcing
- [x] Automated checks: 21/21 pass; batches, treatment, process steps and packages still pass

**7b – Outsourcing lists**
- [x] Outsourcing page (Work menu): active records grouped into Overdue back, To send, At vendor, Back: to check;
      each shows batch + job, vendor, work order, their reference, items, dates, a count mismatch, and opens the batch.
      Search, a status filter (active, overdue, each status, all) and a vendor filter
- [x] Vendor page: Outsourcing section, what's with them now (or everything sent before)
- No new data or queries (7a's checks cover them)

**7c – Vendor invoice and prices**
Decisions (James, 2026-11-19): vendor prices on the vendor; the record shows the expected cost, then the invoiced
amount; the invoice splits out IVA (base, rate, IVA, total) for the gestor.
- [x] `Vendor.prices` (service, unit, cost) with `priceServiceIds` kept automatically; vendor page Prices section
      (outsourced services listed first). A service a vendor has a price for, or that an outsourcing record uses,
      can't be deleted
- [x] Expected cost on the record: the vendor's price × the batch (per item = items with that service, else all;
      per load = loads; per kg = weight; per batch / fixed = 1), each line shown; a missing vendor price or missing
      loads / weight is flagged
- [x] Their invoice: number, date, base, IVA % (21 / 10 / 4 / 0; amount and total worked out, changeable), with the
      difference from the expected cost; base + IVA must make the total. Paid: today, how (the vendor's usual method
      pre-selected). Photo of the invoice with Phase 12
- [x] Outsourcing list: "Invoiced, not paid" filter and a "not paid" note on the rows
- [x] Automated checks: 18/18 pass; 7a 21/21 and vendor checks 15/15 still pass
- Phase 8: the margin (what we charge the client vs the vendor's cost)

**7d – Vendor labels**
- [x] One vendor label per batch going out, using the Vendor label's default design with the vendor's name (and
      client, job, batch, work order, due date) filled in: "Show vendor label" on the batch's Outsourcing section
      while it's out; the work order's Labels section has a "To vendors" group. Printing with Phase 6
- [x] Automated checks: packages 18/18 (vendor label), outsourcing 22/22 (work order's records)

Phase 7 done (2026-11-19), apart from printing (Phase 6), the invoice photo (Phase 12) and the margin (Phase 8).

## Before Phase 8 – Services and pricing review *(James, 2026-11-19; now part of Phase 8, parts 8a–8c)*
Found in the Goldrush order (WO-46): the catalogue already says how each item is charged (Duvet and Mattress
Protector: Wash & Dry per item; linen: Wash & Dry per load + Roller Ironing per item), but a batch decides per load
or per item from the service's own prices, so everything goes into the load. B1 Twin Cabin has 1 load for the linen
while its duvets and mattress protectors are charged per item; B5 Crew is charged per item for this client, which
can't be set on a batch (and Duvet Cover has no per-item wash price).
- Item lines say how each service is charged: service + unit ("in the load" or per item), filled in from the item's
  own catalogue price (else the service's). The batch shows "In the load (N loads)" and "Charged per item"; loads
  only apply to the in-the-load lines and are only needed when there are some
- Batch "Charge by: load / per item" switch (Crew = per item), lines can be changed one by one; later a Client Job
  can remember it, or a quote can set it
- Price preview on the batch (size price → item price → service default), flagging anything with no price; the
  basis for Phase 8's charge lines
- Catalogue tidy-up and checks: Wash & Dry vs Wash, Dry & Fold (one service or two?); default processes that match
  the services an item is priced for; the item page warns when a default-process service has no price
- To decide: can a per-item batch mix per-load lines; are per-item prices the same for every client or agreed per
  client (the open "fixed prices / quotes" question)

## Quicker counting: auto-complete on the item line form *(James, 2026-11-19; later)*
- Category filter above the item list, remembered while adding several lines (starts on the batch's main category);
  a search box on the item list
- Size chosen for you: the only size; else the size last used in this batch; else standard → single → medium
- Quantity starts at 1, with − / + buttons
- Per-item services: only the ones the item has prices for, its default process ticked (fits the pricing review)
- "Add and next": saves the line and keeps the form open with category, size and group remembered

## Phase 8 – Pricing and quotes *(started 2026-11-20; includes the services review, see `docs/servicesThoughts.md`)*
Decided (James, 2026-11-20): parts 8a → 8f below; a batch can mix lines charged per item and in the load; prices are
**without IVA**, which is added at 21%; quotes give both a % discount and specific item + service prices; catalogue
prices are the same for every client unless a quote says otherwise; loads are always entered by staff; per load or per
item is chosen by the person entering the batch. Services → process steps and quicker counting come after Phase 8.

**8a – Services for this item**
- [x] One list per item: each price row (service + unit + price + size prices) gets a **Usual** tick; usual rows, in
      list order, are the default process (`defaultServiceIds` removed). The unit says how it's charged: per item, or
      in the load (per load / kg / batch). A service can be listed both ways, usual one way only
- [x] New batch lines take their charge from the item's usual rows (`splitDefaultServices`), not from the service's
      units: a duvet with Wash & Dry *per item* usual goes on the line, not into the load
- [x] The item line form only offers the item's own per-item services (plus any already ticked)
- [x] Item page: one Services section (usual ones marked, "Usual: Wash & Dry → Roller Ironing"); drying moved to
      Details; the service page lists its items with Usual marked
- [x] Catalogue check on the Items page: items with no usual services, usual services with no price, deleted or
      inactive services, services no item lists
- [x] Migration: the 9 items with a default process got usual ticks (backup in the scratchpad,
      `phase8a/items-backup.json`). Duvet's default *Wash, Dry & Fold* had no price row, so it wasn't ticked
- [x] Checks: catalogue 20/20, batches 35/35

**8b – Batch charges from item lines**
- [x] Each item line has its per-item services (`serviceIds`) and its **in-the-load** services (`loadServiceIds`,
      e.g. Wash & Dry), filled in from the item's usual rows; the item line form shows both, each limited to what
      the item lists
- [x] The batch's `services` are **worked out** every time its lines or charging change (never edited directly): the
      lines' in-the-load services, then the **extras** added by hand (e.g. a per-batch charge). Removing the last line
      that needs a service drops it
- [x] **Charge by** on the batch: by load (× loads), by weight (× kg), or **per item** (each in-the-load service charged
      on each item, e.g. Goldrush's B5 Crew; no load charge on the batch)
- [x] Sub-batches charge no in-the-load services: their items are washed in the main batch's loads. Their lines keep
      the services so they go back with them
- [x] Missing loads / weight flagged on the batch ("Size and charging") and on the work order's batch list
- [x] Migration: all 24 batches got charge by, extras and per-line in-the-load services; every batch's services came
      out the same (backup in the scratchpad, `phase8b/batches-backup.json`)
- [x] Checks: batches 43/43 (10 new)

**8c – Price states and the price preview**
- [x] A service's default price can be left **blank = not set** (flagged); 0 now means €0. Free and By quote stay as
      units (James, 2026-11-20). Hand Ironing, Roller Ironing, Dry Cleaning and Waterproof Apparel's per-item 0 became
      blank (backup in the scratchpad, `phase8c/services-backup.json`)
- [x] **Charges (preview)** on the batch: each batch service (loads / kg / per batch, extras marked) and each item
      line's per-item services (and the in-the-load ones when charged per item), with quantity × price, where the price
      came from (size price → item price → service default; a load price from the items when they all agree), and
      what stops a charge being priced (no price set, loads / weight not entered, on quote, not listed on the item).
      Batch total without IVA
- [x] Work order's batch list: each batch's net total (⚠ when something isn't priced) and the order's total without
      IVA, IVA 21% and total
- [x] Checks: pricing 14/14 (plus a read-only preview of every real work order)

**8d – Charge lines on the work order** *(the basis for invoices, Phase 10)*
Decided (James, 2026-11-20): stored when confirmed, then updated on request; grouped by service + item; staff can
change a price or quantity and add manual lines (no removing or discount lines for now); every line must be priced
before confirming.
- [x] `WorkOrder.charges` (charge lines) and `chargesConfirmed` (who, when). Each line: service, item, size,
      description, unit, quantity, unit price, IVA rate (21%), amount without IVA, where the price came from, the
      batches it came from, and who changed it by hand
- [x] Suggested from the batches' price previews, grouped across batches by service + item + size + unit + price
      ("Roller Ironing · King Duvet Cover × 10 @ €1.50", "Wash, Dry & Fold × 7 loads")
- [x] Charges section on the work order: before confirming, the suggestion with totals and what isn't priced;
      **Review and confirm**: a form to change quantities / prices (marked "changed by hand" with who and when), type
      in what couldn't be priced, add manual lines (description, optional service, unit, quantity, price); saving is
      blocked until every line is priced. After: the stored lines, totals (without IVA, IVA 21%, total), who confirmed
- [x] When the batches change after confirming: a warning listing the differences (new, changed, gone, hand-changed
      lines whose count changed) and **Update from batches** (manual and hand-changed lines kept)
- [x] The work order's batch list keeps each batch's preview total; the order total moved to Charges
- [x] Checks: charges 20/20; pricing 14/14 and work orders 27/27 still pass
- Later: locked once invoiced (Phase 10); quotes as a price source (8e)

Decided for quotes (James, 2026-11-20): specific prices for an item + service (any size or one size) and for a service
alone (e.g. per load); a % discount for anything not priced; only **Accepted** quotes that haven't expired apply, most
specific first (work order → Client Job → client); the one-off fixed price is part of it; quotes are numbered (QU-0001),
printing / emailing later. Split into 8e (the quotes), 8f (quotes in the prices), 8g (work order from a quote).

**8e – Quotes**
- [x] `quotes` collection: number (QU-0001, counters/quotes), name, client, optional Client Job, optional work order,
      status Draft → Sent → Accepted / Declined (sent and decided dates; back to Draft to change it), valid until,
      discount %, specific prices (service, item or any, size or any, unit, price), fixed price (work order quotes
      only), notes. Service and item ids kept in step
- [x] Billing → Quotes: list (newest first, status filter, what each is for and offers, Expired badge), New quote, and
      a quote page (status steps, details, prices with the catalogue price shown for comparison, delete). Replaces the
      placeholder Quotes section (the old unused quote type is gone)
- [x] Delete protection: a client, Client Job, work order, service or item used by a quote can't be deleted
- [x] Checks: quotes 24/24

Decided for 8f (James, 2026-11-20): a discount shows as the discounted price on each line ("10% off · QU-0004"), not
a separate discount line; when two quotes apply at the same level the newest wins; a fixed price makes the charges one
"As quoted" line (the batch previews stay for comparison); a "Per quote" service takes an applying quote's price for it.

**8f – Quotes in the prices**
- [x] The price lookup uses the applying quotes, nearest first (work order → Client Job → client, newest first in each):
      a quote's own price (this item and size, this item in any size, any item; a load service only takes an item
      price when every item in the load has it), else the first discount off the catalogue price. Units must match,
      except a "Per quote" service, which takes the quote's unit (per load / kg / batch on a batch, per item on a line).
      Free stays free
- [x] Price sources "quote price" and "discounted" (the old "on quote" state is now `on-quote`) on the batch previews
      and charge lines; lines keep `quoteId` and a price note ("QU-0004 price", "10% off · QU-0004"), cleared when the
      price is typed by hand
- [x] Fixed price: the suggested charges become one "As quoted · name (QU-0004)" line × 1
- [x] The work order's Charges show the quotes pricing it; the batch preview says which quotes it used; when a quote
      starts or stops applying, the differences say "price €25.00 → €22.50 (10% off · QU-0004)" / "The quote no longer
      applies"
- [x] Work orders keep `quoteIds` (from their charge lines) in step: a quote used by charge lines can't be deleted
- [x] Checks: quote pricing 21/21; charges 20/20, pricing 14/14, quotes 24/24 still pass

Decided for 8g (James, 2026-11-21): a one-off quote can be made "for the next work order" and is linked to the work
order started from it; item prices can have an optional expected quantity, copied to the work order's expected items;
start from the New work order form and from an accepted quote's page; only Accepted, unexpired quotes can start one.

**8g – Work order from a quote**
- [x] Quotes: `oneOff` (a quote on a work order is one-off; with no work order yet it's "for the next work order",
      needs its Client Job, and prices nothing until linked); fixed price on one-off quotes only; optional expected
      quantity on item prices (whole number)
- [x] Quote form: Work order → "Next work order (one-off)"; prices have an Expected field; the quote page shows
      "expect 6" and a **Start work order** button (accepted, unexpired, not linked yet) that opens the New work order
      form ready filled
- [x] New work order form: "Start from" lists the job's startable quotes (client-wide, job-wide, one-off for the next
      order) and previous orders to copy, one or the other
- [x] Creating it (same transaction as the number): the quote is checked again, its expected quantities become the
      expected items (one per item + size, the larger quantity), a one-off quote is linked to the new work order, and
      the work order keeps `quoteId`. Expected vs counted says "Expected from QU-0004 · name"
- [x] Delete: a quote a work order was started from can't be deleted; deleting a work order releases its own one-off
      quote (back to "next work order") instead of being blocked by it
- [x] Checks: quote start 17/17; quotes 24/24, quote pricing 21/21, work orders 27/27, expected 15/15 still pass

**8h – Quotes for new clients** (James, 2026-11-21: a quote is often the first thing made, e.g. a WhatsApp enquiry;
the client status is the existing **Prospect**, jobs get a new **Pending**; the quick form has an optional phone)
- [x] Client Jobs: new status Pending (badge on the job lists and page; in the status dropdowns)
- [x] Quote form: "New client" next to Client (name, type, optional phone, first Client Job's name and type), creating
      a Prospect client and a Pending job together and choosing them; "New Client Job" next to Client Job (name, type),
      Pending. Prospect / pending shown in the dropdowns; inactive clients and jobs hidden there
- [x] The first work order for a Pending job makes it Active, and a Prospect client Active, in the same transaction as
      its number (accepting the quote doesn't change them)
- [x] The walk-in quick add and the new enquiry share one "client + first job" function
- [x] Checks: prospect 9/9; quote start 17/17, work orders 27/27 still pass

Phase 8 is done. Still open from the outline: how a client's **fixed prices** are stored (a repeatable quote covers
it for now).

### Phase 8 outline (from the workflow)
- Charge lines on the work order, suggested from batches and item lines, each storing its own price and source:
  one line per batch service (loads/kg × price) and one per item service (counted quantity × item price)
- Price lookup order: work order quote → Client Job quote → client quote → fixed prices → catalogue
- Quotes: repeatable / one-off / fixed price, attached to client, Client Job or work order; expiry
- Wizard: start From a quote
- To decide first: how a client's fixed prices are stored

## Phase 9 – Collection and delivery *(started 2026-11-21)*
Three parts: **9a** Delivery Zones · **9b** Trips (`logistics` collection) and their charge lines · **9c** the
delivery list, a page in the admin app (not the Apps section, which isn't part of this work: James, 2026-11-21).

Decisions (James, 2026-11-21):
- **One price type per zone:** Free, a fixed price per trip, or a price per km (km entered on the trip). The combined
  "Standard" (€5 + €2/km + €5/kg) is dropped; it can come back later if needed.
- **Each trip is charged:** *Both* gives two charge lines at the zone price (Collection + Delivery), each editable.
- **Trips come from the logistics choice:** Collection / Delivery / Both creates the matching trips, with the Client
  Job's address and zone and the due date; edited on the work order. Changing the choice adds or removes trips.
- **Driver list now, payments in Phase 10:** the driver can also note a payment taken (cash / card, amount) on the
  trip, to become a real payment in Phase 10.

### 9a – Delivery Zones
- [x] `DeliveryZone` (`delivery-zones`): name, status, pricing (free · fixed · per-km), price (per trip or per km;
      none when free), ports and towns, notes. Service checks: a name; a price of 0 or more unless free (free clears
      it); places trimmed, blanks and repeats removed
- [x] Setup → Delivery Zones: list (search by name, port or town; filter by price type and status), add form, page
      (details, the Client Jobs using it, notes); delete refused while a Client Job (or a trip, 9b) uses it
- [x] `ClientJob.deliveryZoneId`: the usual zone, set under Location; suggested when a zone lists the job's town
- [x] Rules: `delivery-zones` and `logistics` added to the allowed list (deployed 2026-11-21)
- [x] Test: zones 13/13
- [ ] Your zones: add Free / Zone 1 / Zone 2 / Zone 3 / Distance with their ports and towns, and set each Client
      Job's zone. The 7 delivery services can go once trips charge from zones (9b)

### 9b – Trips
- [x] `Trip` (`logistics`): work order, client, Client Job, kind (collection · delivery), status (planned · done),
      timing (fixed slot · when ready, deliveries only), day, optional time window, address, notes for the driver,
      zone, km
- [x] Created with the work order (same transaction) from its logistics choice: the Client Job's address and usual
      zone; a collection booked for today, a delivery as a slot on the due date
- [x] Changing the choice adds or removes trips (asks first; a trip already done can't be removed). Trips aren't
      added or deleted on their own; they're deleted with their work order
- [x] Checks: "when ready" only for deliveries (clears the day and times); times like 10:00, the window runs
      forwards, a window needs a day; km 0 or more
- [x] A delivery's slot day becomes the work order's due date (the agreed day)
- [x] Charge line per trip at its zone's price: "Collection · Zone 2" × 1 @ €40; per km = km × price; a free zone
      gives a €0 line (shown on the invoice as free); flagged when there's no zone, no price or no km. Confirmed
      charges show "The trip was removed" or a price change, and "Update from batches and trips"
- [x] Work order page: Collection and delivery section with the choice and a card per trip (when, address, notes,
      zone, its charge), each editable
- [x] Zones used by a trip can't be deleted
- [x] Test: trips 30/30 (9b and 9c); work orders 27/27, prospect 9/9, quote start 17/17, charges 20/20 still pass
- Older work orders have no trips: changing their choice and saving adds them

### 9c – Trips list (Work → Trips, `/trips`)
- [x] A day's trips (today by default; day picker, day before / after), by time window; filter collections or
      deliveries only
- [x] Groups: Overdue (earlier day, not done; shown on today) · the day · Ready to deliver ("when ready" deliveries
      whose work order is Ready / Out for delivery) · Not booked yet · When ready: still in progress
- [x] Each trip: client and Client Job, work order number (link), time, address, driver's note, client phone (tap to
      call), packages packed (deliveries), and a warning when a delivery's work order isn't ready yet
- [x] Mark collected / delivered, with an optional payment taken (cash · card, amount, note). A collection makes a
      Scheduled work order Received; a delivery makes it Delivered; dates recorded as when moved by hand
- [x] Undo (back to planned, payment note cleared; the work order's status is left for you to move back)
- [x] The work order's trip cards show done by whom, when, and the payment noted
- [x] Test: in the trips test (30/30)
- Later: invoice and amount to collect on each delivery (Phase 10); route order; proof of delivery

## Phase 10 – Invoicing and payment *(started 2026-11-21)*
Three parts: **10a** invoices · **10b** payments · **10c** the VeriFactu provider.

Decisions (James, 2026-11-21):
- **The app issues and manages invoices itself.** Nothing is sent to Express Invoice Plus.
- **VeriFactu: ready now, provider later.** Invoices are made the VeriFactu way from the start (gap-free numbers,
  never edited or deleted, corrective invoices). 10c connects a VeriFactu API provider (e.g. B2Brouter, a
  colaborador social, so no certificate of our own) through a Cloud Function, before the legal date: 1 Jan 2027
  for companies, 1 Jul 2027 for others (RDL 15/2025; a further delay to 2028 is announced, not yet law). Check the
  date and the company type with the gestor.
- **Both kinds, by client:** walk-ins / individuals get a simplified invoice (ticket, series T; lavanderías may
  issue them up to €3,000 incl. IVA, RD 1619/2012 art. 4.2); everyone else a full invoice (series F). Changeable
  when issuing.
- **One invoice per work order**, also for account clients (unpaid ones are paid together on their day, 10b).
- **Numbers by year:** F2026-0001, T2026-0001, R2026-0001 (corrective), restarting each 1 January.
- **Corrections: credit, then re-issue.** A corrective invoice (R) cancels the wrong one in full; the charges
  unlock, are fixed, and a new invoice is issued.
- **Your details in Settings → Invoicing**; client tax number and invoice name in the client's Billing section,
  asked for when issuing a full invoice without them.

### 10a – Invoices
- [x] `Invoice` (`invoices`, id = its code): series, year, number, kind, status (issued · corrected), issue date,
      work order, client, issuer and customer copied at issue, lines copied from the confirmed charges, IVA by
      rate, net, IVA, total, footer (with the IBAN); corrective links both ways with the reason
- [x] Issue (work order → Invoice section): one transaction takes the next number for series + year (no gaps, no
      repeats), links the work order (`invoiceId`, `invoiceCode`), and locks its charges. Checks: charges confirmed,
      no live invoice, your details complete, full invoice has the client's tax number and address, simplified up
      to €3,000 incl. IVA, total above €0
- [x] Correct (invoice page): reason required; corrective invoice R with the same lines negative; original marked
      corrected (kept); the work order unlocks. A corrective invoice or a corrected one can't be corrected again
- [x] Firestore rules: invoices can be created and read; the only change allowed is marking corrected; never deleted
      (except invoices made by the automated tests, customer name ending "(test)")
- [x] Invoices list (Billing → Invoices): search by number, client or tax number; filter by series and year
- [x] Invoice page: details, links, Correct, and the printable invoice (Spanish / English, A4; Print or save as PDF)
- [x] Settings → Invoicing: legal name, trading name, NIF / CIF, address, email, phone, IBAN, footer
- [x] Client Billing: tax number (NIF / CIF / VAT) and name on invoices
- [x] A work order or client with invoices can't be deleted
- [x] Trips list: deliveries show their invoice, or "Not invoiced yet"
- [x] Test: invoices 26/26; charges 20/20, work orders 27/27, trips 30/30, quote pricing 21/21 still pass
- [ ] Yours: fill in Settings → Invoicing, then issue a test invoice and print it
- Note: test invoices use up numbers in the dev project, so its series have gaps. The production project starts clean.

### 10b – Payments
Decisions (James, 2026-11-21): tick the invoices a payment covers (unpaid ones, oldest first, ticked with what's
due); methods cash · card · bank transfer · Bizum; a driver's payment becomes a real payment on the invoice straight
away (no invoice yet = a note to record); money on a corrected invoice moves to the work order's new invoice.
- [x] `Payment` (`payments`): client, in / out (refund), date, method, amount, allocations per invoice (they add up to
      the amount), reference, note, trip
- [x] Invoices keep `amountPaid` and unpaid / part paid / paid, updated in the same transaction (the rules allow only
      these and the corrected fields to change)
- [x] Record payment: the client's unpaid invoices, oldest first; untick or lower an amount for a part payment. No
      overpaying, only the client's own payable invoices, no invoice twice. A payment can't be edited; deleting one
      (recorded by mistake) takes its amounts off the invoices again
- [x] Corrected invoice: what was paid stays on it as the client's credit; issuing the work order's new invoice moves
      it there (oldest payment first, up to the new total); anything left can be refunded (a payment out)
- [x] Driver's payments: marking a delivery done with a payment records it on the invoice (not more than is due).
      With no invoice yet it stays a note: Payments lists it under "to record". Undo is refused while it's recorded
- [x] Billing → Payments: owed in total, credit, driver's payments to record, Record payment (choose a client),
      every payment (delete)
- [x] Invoice page: paid / due, its payments, Record payment, Refund credit. Invoices list: payment badge, credit
      badge, filter unpaid / paid / credit
- [x] Client page: Invoices and payments (what they owe, credit, Record payment, payments, all invoices)
- [x] A client with payments can't be deleted
- [x] Test: payments 26/26; invoices 25/25, trips 30/30, work orders 27/27 still pass
- Driver's payments are cash or card (as in 9c); Bizum / transfer are recorded in the office

### 10c – VeriFactu *(before the legal date)*
- Provider account and API key; a Cloud Function registers each invoice and correction; hash chain, QR code on the
  printed invoice, event log; check with the gestor

## Phase 11 – Dashboard *(outline; when the app has enough test data)*
Decision (James, 2026-11-16): the Dashboard keeps its sample data (`views/dashboard/sampleData.ts`, marked "Sample
data") until there's enough test data to show. Then each widget is connected here, not during the other phases.
- Work orders in progress: count of received / processing / ready / out for delivery, by stage, plus "N pickups
  scheduled". The sample's stages are the old ones (Inspecting, Quality check) and need replacing
- Due soon: active orders that are overdue, due today or due tomorrow, soonest first, each linking to its order.
  `dueState()` and the shared `DueBadge` (`views/work-orders/`) already exist from Phase 3
- KPI tiles: received today, due today, completed this week (from `dateReceived`, `dueDate`, `dateHandedOver`),
  revenue this month (needs Phase 8/10)
- Items processed per day (needs Phase 4 counts or Phase 5 process steps)
- Top clients by revenue and service mix (need Phase 8 charge lines)
- Recent activity across the team (needs an activity log; see Later)
- Remove the "Sample data" badge and the sample file once every widget is connected

## Phase 12 – Issues and photos *(outline; moved from 4c, James 2026-11-16)*
- Issues: note + photos, linked to a batch (optionally an item line), where found (intake, after washing, ironing),
  status (found → reported to client → in treatment → removed / cannot be removed)
- Raising an issue offers to move the affected items into a sub-batch (4b's split; the 5d "send for treatment"
  shortcut is where issues found at ironing will start)
- Closing an issue as "cannot be removed" (moved from 5d): the client is told, the item is packed separately with its
  label (Phase 6)
- Firebase Storage rules for the photos (Storage is already activated)

## Phase 13 – Time tracking (labour) *(outline; James, 2026-11-19)*
Based on James's Task Timer (`.docs/taskTimer/`, built and used at work): tasks with sub-tasks, one timer running at a
time (starting another stops it), each stop saves a log (start, end, duration, note), totals, JSON export / import,
stored only in that browser. Bringing it into the app gives the labour time a work order takes, alongside process
steps (which time the machines and steps, not the people).
- Time logs in the database: who, task type, optional detail (like the timer's sub-tasks), start, end, note, and
  optionally the work order and batch it was for
- Task types from a list so they can be added up: Sorting, Counting, Inspection, Treatment, Ironing, Folding, Packing,
  Loading, Delivery, Admin, Other
- One timer per person: starting a new task stops the running one
- Start where the work is ("Start: Counting B1" on the batch, "Start: Packing" on the work order), and a running
  timer pill in the app shell (current task, clock, Stop) on every page; fits the Apps → Laundry screens
- Ironing / treatment steps: starting the step can start the person's timer, so it isn't timed twice
- Labour on the work order (by task, by person); averages over time (minutes per item counted, per load folded)
  to check prices cover the labour (feeds the services and pricing review)
- Optional: import the timer's JSON export so existing timings aren't lost

---

## Waiting on James
- [x] Label printer (2026-11-19, notes on the Lavafast client): **Brother QL-810W**, labels **2.4 × 1.1 in = 62 × 29 mm**
      (die-cut), made today in P-touch Editor. Print from a PC first, phones later
- [ ] Red text: check whether your labels can print red (as far as we know only Brother's black/red continuous roll,
      DK-22251, can; on the die-cut labels red would come out black)
- [x] Invoicing software: **Express Invoice Plus** (2026-11-19)
- [ ] What the gestor handles, VeriFactu

## Later
- [ ] Production Firebase project (a completely new project). The current project stays as the dev environment,
      where testing with the Claude test accounts is safe
- [ ] Operator app (mobile wizards: counting, process steps, moving batches) and driver app
- [ ] Driver role; roles and permissions across screens and rules (from ReworkTasks)
- [ ] Product stock and reordering; equipment maintenance records
- [ ] Supplier prices: vendors of type Supplier list their products and costs; a product's free-text supplier becomes
      a link to a vendor (James, 2026-11-15)
- [ ] Proof of delivery; delivery list in route order; QR codes on labels
- [ ] From ReworkTasks: lazy-loaded routes, forgot password, change password, user activity log, existing users'
      role claims, deploy and merge `rework` (James)
