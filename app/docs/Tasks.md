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
- [ ] Decide what happens to existing data: WO-0001 and the basic Batch records (export, then clear or convert)
- [ ] Firebase Storage set up with rules (needed for issue photos in Phase 4 and vendor invoice photos in Phase 7)

## Phase 1 – Setup lists
Things other records point to, so they come first. All edited in the app, nothing hard-coded.

**Equipment**
- [ ] `Equipment`: name, type (washer, dryer, roller iron, hand iron… list can grow), capacity in loads,
      recommended load?, programs/settings, status (available · in use · out of service)
- [ ] Equipment section: list with type and status filters, add, page with sections

**Products and wash programs**
- [ ] `Product`: name, type, status (a plain list; stock comes later)
- [ ] `WashProgram`: name, temperature, cycle, spin, products, approx duration
- [ ] Default wash program per batch type / item category

**Vendors**
- [ ] Slim down `Vendor` (name, contact details, services they do, notes, status)
- [ ] Vendors section

**Catalogue additions**
- [ ] `CatalogItem`: default services and drying method (tumble / hang)
- [ ] `Service`: in-house / outsourced, default vendor

**Finish**
- [ ] Rules for the new collections, deployed (James OKs)
- [ ] Automated checks with the test accounts
- [ ] Enter today's machines, products and programs through the app

## Phase 2 – Clients and Client Jobs: standing instructions
- [ ] `ClientJob`: usual turnaround, inspection level (basic · standard · detailed), keep bags separate,
      wash program overrides, packing style, delivery zone (once zones exist), notes
- [ ] `Client`: payment terms (on receipt · fixed date), invoice email
- [ ] Walk-ins: quick add (name + phone, type *individual*) with an automatic **General** Client Job
- [ ] Standing instructions panel (a shared component, shown later at the top of every batch)

## Phase 3 – Work orders and the New Work Order wizard
- [ ] `WorkOrder`: due date required, new statuses (scheduled → received → processing → ready →
      out for delivery → collected / delivered), logistics (none · collection · delivery · both), bags
- [ ] Wizard: Drop-off now and Arrange pickup (From a quote and Copy come with Phases 8 and 4)
- [ ] Due date pre-filled from the Client Job's usual turnaround
- [ ] Bag labels on screen ("Villa Sol 1/3"); printing them comes with Phase 6
- [ ] Dashboard: due today / tomorrow / overdue from real data

## Phase 4 – Batches, counting and inspection *(outline)*
- Replace the `Batch` type completely; batches belong to a work order and list their bags
- Item lines with optional group label (room); services filled in from item defaults
- Sub-batches (one level; an item is only ever in one place)
- Issues: note + photos, where found, status; offer to move items to a sub-batch
- Expected vs counted; Copy a previous work order (wizard)

## Phase 5 – Washing, drying and ironing *(outline)*
- Runs: machine + program + batches (net/tag numbers), products used, who, start/end
- Machine status at a glance
- Dry runs in smaller loads; hang-dry sub-batches; timing warning at intake
- Ironing recorded on the batch (who, equipment, optional times); second inspection
- Batch status loop, *waiting for treatment*, *partly packed*

## Phase 6 – Packaging and labels *(outline; waiting on printer model and label size)*
- Package lines (batch, description, quantity), descriptions picked from ones used before
- Label print page sized to the label; "stain cannot be removed" label

## Phase 7 – Outsourcing *(outline)*
- Outsourcing record (vendor, out/back, reference, status, returned count, vendor invoice and payment)
- Outsourcing list: what's out, what's overdue back; cost vs price

## Phase 8 – Pricing and quotes *(outline)*
- Charge lines on the work order, suggested from batches and item lines, each storing its own price and source
- Price lookup order: work order quote → Client Job quote → client quote → fixed prices → catalogue
- Quotes: repeatable / one-off / fixed price, attached to client, Client Job or work order; expiry
- Wizard: start From a quote
- To decide first: how a client's fixed prices are stored

## Phase 9 – Collection and delivery *(outline)*
- Trips (date, address, fixed slot or when ready), a charge line per trip
- Delivery zones (to confirm the proposal first)
- Delivery list (driver's view): stops, packages, invoice, amount to collect; mark delivered / collected

## Phase 10 – Invoicing and payment *(outline; waiting on the gestor / invoicing software check)*
- One invoice per work order, built from charge lines; sequential number; locked once issued
- Payments (one payment can cover several invoices); unpaid invoices per client
- Decide: does the app issue invoices itself (VeriFactu) or pass them to the existing software?

---

## Waiting on James
- [ ] Label printer make, model and exact label size; does printing need to work from a phone or tablet?
- [ ] Invoicing software name, what the gestor handles, VeriFactu

## Later
- [ ] Production Firebase project (a completely new project). The current project stays as the dev environment,
      where testing with the Claude test accounts is safe
- [ ] Operator app (mobile wizards: counting, runs, moving batches) and driver app
- [ ] Driver role; roles and permissions across screens and rules (from ReworkTasks)
- [ ] Product stock and reordering; equipment maintenance records
- [ ] Proof of delivery; delivery list in route order; QR codes on labels
- [ ] From ReworkTasks: lazy-loaded routes, forgot password, change password, user activity log, existing users'
      role claims, deploy and merge `rework` (James)
