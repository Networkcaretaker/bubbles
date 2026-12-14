# Bubbles LIMS – Tasks

The master list. A phase is ticked only when nothing in it is left open. Each set of tasks has its own file with
the details: [ReworkTasks.md](ReworkTasks.md) · [WorkflowTasks.md](WorkflowTasks.md) · [FeatureTasks.md](FeatureTasks.md).
The workflow spec is [workflow.md](workflow.md).

---

## Rework Tasks
- [x] Phase 0 – Prep
- [x] Phase 1 – Colour theme
- [x] Phase 2 – App shell
- [x] Phase 3 – Shared building blocks
- [ ] Phase 4 – Users (first section on the new setup)
- [x] Phase 5 – Clients and Contacts (built together)
- [x] Phase 6 – Services and Items
- [ ] Phase 7 – Work Orders and basic collections

## Workflow Tasks
- [x] Phase 0 – Prep
- [ ] Phase 1 – Setup lists
- [ ] Phase 2 – Clients and Client Jobs: standing instructions
- [x] Phase 3 – Work orders and the New Work Order form
- [x] Phase 4 – Batches, counting and inspection
- [x] Phase 5 – Washing, drying and ironing
- [x] Phase 6 – Packaging and labels
- [x] Phase 7 – Outsourcing
- [x] Phase 8 – Pricing and quotes
- [ ] Phase 9 – Collection and delivery
- [ ] Phase 10 – Invoicing and payment

## Feature Tasks
- [ ] Phase 0 – Prep
- [ ] Phase 1 – Dashboard
- [ ] Phase 2 – Issues and photos
- [ ] Phase 3 – Time tracking (labour)
- [ ] Phase 4 – Quicker counting: auto-complete on the item line form
- [ ] Phase 5 – Label designs by job type
- [ ] Phase 6 – Install from a QR code (idea, later)
- [ ] Phase 7 – Messages: conversations for the team, topics with a status board, links to records
- [ ] Phase 8 – Staff: timeclock (start, breaks, stop) and hours worked, with edits logged
- [ ] Phase 9 – Laundry app and Client app: first sketch (pickers, dashboards, their own menus)

---

## Waiting on James
- [x] Label printer (2026-11-19, notes on the Lavafast client): **Brother QL-810W**, labels **2.4 × 1.1 in = 62 × 29 mm**
      (die-cut), made today in P-touch Editor. Print from a PC first, phones later
- [ ] Red text: check whether your labels can print red (as far as we know only Brother's black/red continuous roll,
      DK-22251, can; on the die-cut labels red would come out black)
- [x] Label printing works (2026-11-30): set the label size (62 × 29 mm) in the printer's own **Printing
      preferences**. The app then prints labels as designed (not turned, no outline). The original P-touch software
      then printed its labels portrait and stopped; setting its pages to **landscape** fixed it, so both print.
      Phones: not tried yet
- [ ] Label printing in the app (2026-11-30): print all or selected labels from Work order → Labels, Batch → Packing
      and Outsourcing; a batch can choose its package label design. To test on the printer: several labels in one
      print (no blank label at the end), copies, and a batch with a non-default design
- [ ] Package count on labels (2026-12-01): a "Package count (3/7)" field for package and stain designs, numbering
      the packages across the whole batch in packing order. To check: James's new design with the count
- [x] Work order → Labels: ready batches (James 2026-12-02). A Ready batch has red text under it, and its package
      labels show greyed in the print panel: left out of Print all and can't be selected. Reprints from the batch's
      own Packing section, never restricted there
- [x] Invoicing software: **Express Invoice Plus** (2026-11-19)
- [ ] What the gestor handles, VeriFactu

## Tweaks
- [x] List layouts (2026-11-28): every list section on one pattern. Filters stay on when the panel closes and show
      under the page title (`useUrlFilters`, `FilterSummary`, compact `FilterPanel`); cards / tiles / table
      (`ViewSwitcher`, `DataTable`) with a column choice saved per device (`useTableColumns`, `ColumnPicker`);
      the card button that opens the record is primary and last; counts link to the filtered list (`CountCell`).
      Done: Clients, Client Jobs, Contacts, Users, Work Orders, Batches, Machines, Quotes, Invoices, Payments (with
      a payment page), Services, Items, Equipment, Products, Wash recipes, Delivery zones, Vendors.
      Left as they are: Labels, Logos, QR codes. Logistics and Outsourcing later, with their own ideas (James)
- [ ] Wizards (James, 2026-11-28): step-by-step adding for phones, opened from a section's + menu; the usual forms
      stay. Full screen on every device, saved once at the end, optional steps can be skipped. Shared pieces:
      `components/wizard` (`useWizardSteps`: steps, Previous = phone back button; `WizardScreen`: progress, fixed
      buttons, big choices, review, done). Pattern from solid-slabs' add-card and inspection wizards
  - [x] Add client: type → name → contact → address → billing → first Client Job (Pending) → contact person → their
        role (only with a contact) → review → done (New work order with a job, Add a Client Job without)
  - [x] Add user: name → email, phone, WhatsApp → role → password → review → done (starts Active)
  - [ ] Add Client Job (next; draft steps discussed 2026-11-28: client, type, name, location, standing instructions,
        review, done; questions: also from the client's page? a New client option inside it?)
  - [ ] Question for James: should the Client Jobs add form default new jobs to Pending, like the wizard?
  - [ ] Question for James: enquiry clients (quote quick add, 8h) are Prospect with a Pending job until their first
        work order; a job added to them later (e.g. from the quote form) now makes them Active. Keep, or change?
- [x] New clients start as Prospect; a Client Job makes them Active (form, wizard, adding a job). Walk-ins are Active
- [x] Dev → Updates (2026-11-28): day-by-day update log for people using the app, in `views/dev/updateLog.ts`.
      Add the day's changes before each commit
- [ ] Item sets (James, 2026-12-05): groups of items with sizes and amounts, e.g. Superking Linen Set
  - [x] Setup → Item Sets section ('item-sets'): name, category, status, lines (item + size + how many), notes.
        Items come from the set's category, with "Show items from all categories". Items used in a set can't be deleted
  - [x] Deploy the Firestore rules (adds 'item-sets'), 2026-12-05
  - [x] Choosing an item on a set line fills in its first size (James, 2026-12-05)
  - [x] Copy a set (like Copy item): new name, category and status, same item lines; notes not copied
  - [x] Batch item line form: choosing an item fills in its first size, and a new line's quantity starts at 1
  - [x] Batch page → Items: + menu Add item / Add set. A set adds a line per set item (size, amount × how many sets,
        the item's usual services), grouped under the set's name (editable). One save (`addItemLines`)
  - [x] Laundry app → Inspection counting: Add a set (SetSteps: category → set → how many → check), one save;
        also offered after adding an item or a set. Lines grouped under the set's name (not shown in the app)
- [x] More item categories (2026-12-05): Delicates, Accessories, Uniforms, Sport, Workwear, Wetwear, Soft
      Furnishings, Home Upholstery, Boat Upholstery, Carpets, Other
- [x] Item Reference (2026-12-05): optional free text, the laundry's own code, for people only (Details + search).
      New sizes XS and XXXL
- [x] Laundry app → Booking In → New order: a third option "From a quote", next to New work order and Clone
      (James, 2026-12-11). Only shown when the client has a startable quote for the job (Accepted, unexpired: the
      same quotes the admin New work order form's "Start from" lists, 8g)
- [x] Batch sets (James, 2026-12-12): saved batches with their items, one or several in a set, e.g. 5 cabin motor
      yacht (a batch per cabin), to build orders quicker
  - [x] Setup → Batch Sets ('batch-sets'): name, status, batches in order (name, optional colour, item lines; fill
        from an item set), notes, copy, delete. Items used in a batch set can't be deleted
  - [x] Deploy the Firestore rules (adds 'batch-sets'), 2026-12-12
  - [x] Work order → Batches: Add from a batch set (all its batches, items counted with their usual services)
  - [x] Laundry app → Inspection (new and continue): Add a batch set → set → bags per batch (one bag each
        pre-chosen when the counts match) → check; items counted (shared useAddBatches)
- [ ] Bookings (James, 2026-12-14): 'bookings', requests to bring us laundry. Simple for now, to build on
  - [x] Admin → Customers → Bookings: list (cards, tiles, table), add, page (status, details, notes)
  - [x] Deploy the Firestore rules (adds 'bookings'), 2026-12-14
  - [ ] Later: start a work order from a booking; booking in the Client app; the Lavafast website's form, through a
        Cloud Function (no database access from the website)
- [ ] Machines collection (James, 2026-12-11/12): 'machines' (name, equipmentId, status, Auto Run, notes) and
      'machine-services' (servicing: date, kind, vendor, what, cost, reference, next due, note). Equipment keeps type,
      make, model, capacity, programs. Steps use machineIds, queued batches queue.machineId
  - [x] Code: types, services, hooks, Machines list (+ Add machine), machine page (details, equipment, programs,
        queue, Servicing, notes, delete), Equipment pages (machines using it), laundry app stages, welcome page,
        Auto Run function, vendor type Machine service & repair
  - [x] Deploy the Firestore rules (adds 'machines', 'machine-services'), 2026-12-13
  - [x] Run the migration, 2026-12-13 (a machine per equipment, same id; rename the fields; backup first). Dry run 2026-12-12:
        9 equipment, 59 process steps, 3 packing-queue batches
  - [x] Deploy the functions (Auto Run reads 'machines'), 2026-12-13
- [ ] Products, Suppliers and Stock (James, 2026-12-13). Products are unbranded (e.g. Oxi Blanco Gel); the brands
      we buy are stock of a product, and any brand counts towards it, so recipes and washing only see the product
  - [x] 1. Products: no brand or supplier (code)
  - [x] 1. Run the migration, 2026-12-13: brand / supplier text into a note on each product (backup first):
        11 products, 10 notes
  - [x] 2. Suppliers collection, separate from vendors: details, contact info (with website), contacts (supplierId),
        Usually (how we buy: shop / they deliver; payment), notes. No arrangements / services / outsourcing. The vendor
        type Supplier is gone; machine service vendors aren't offered for outsourcing
  - [x] 2. Rules deployed ('suppliers') and migration run, 2026-12-13: Mercadona and Eroski moved (same id), no contacts
  - [x] 3. Brands on a product's page ('product-brands': brand, pack, amount in a pack in the product's unit, barcode,
        status) with each supplier's current price, cost per L / kg / capsule, Cheapest. Supplier → Prices
        ('supplier-prices', a record per price so the old ones are the history): current price per brand, change from
        the last, history, new price, fix / delete a mistake. Products list: Brands column, search by brand.
        Rules deployed 2026-12-13. Brands to be entered by hand (the old brand text is in each product's notes)
  - [x] 4. Stock, worked out (never stored): last stock take + deliveries since − what washing used since (process
        steps), oldest lot first (functions/stock_functions, tested). 'stock-deliveries' (lines: brand, packs, price per
        pack; a different price can be saved as the supplier's new price) and 'stock-counts' (packs per brand, part
        packs). Admin: Work → Stock (products, Low first, by brand, days left, value; record a delivery; stock take;
        recent deliveries and stock takes, delete), product page → Stock (on the shelf by lot, used since, washes not
        counted, reorder level, stock take for the product), supplier page → Deliveries, dashboard → Low stock (real
        data). Laundry app: Delivery in wizard (supplier → packs per brand → check → save; prices from the supplier's
        current price; receivedBy). Rules deployed 2026-12-13. Not yet: editing a delivery or stock take (delete and
        record again)
  - [x] 5. Shopping list and laundry app Inventory (James, 2026-12-13): 'stock-orders', one open list per supplier (On
        the list → Ordered / To collect → Received / Bought), collected or delivered (from the supplier's How we buy).
        Admin: Stock page cart per product (pack, supplier, packs suggested to get over the reorder level), Shopping
        list section (edit packs, take off, Mark as ordered / Ready to collect, Back to the list, Received / Bought →
        the delivery form filled from the list, delete, recently received). Laundry app: Inventory tile (replaces
        Delivery in) → products Low first → product (on the shelf, on the list, Add to shopping list: pack with
        Cheapest → supplier with prices → packs) → Shopping list (prices shown, take off while on the list,
        Received / Bought → Delivery in filled from the list). Staff add, the admin app orders. Rules deployed.
        Later: staff permissions may limit laundry app features (James)
  - [x] Stock page reworked (James, 2026-12-13): products only, card / tiles / table, search and Stock filter; card
        cart → add to list; menu → Stock → Shopping list (/stock/shopping-list), Deliveries (/stock/deliveries, record
        there), Stock take (panel with recent stock takes). Add to list is supplier first (only suppliers selling it,
        cheapest first; any supplier when none has a price), then that supplier's packs (admin and laundry app)
  - [x] Delivery in (laundry app): Fill in from the shopping list once the supplier is chosen; step 2 shows only that
        supplier's packs (no Other brands). A delivery made from a list deletes the list (admin and laundry app), so
        Recently received is gone
  - [ ] Later (James, 2026-12-13): the cost of the products in each wash, per batch and work order, from the delivery
        prices; with Feature Phase 3 (Time tracking) for the total cost of a job

## Later
- [ ] Delivery zone filter on Client Jobs, so a zone's Client Jobs count (Delivery zones table) can link to them
- [ ] Client Job status set by the app (James, 2026-11-24): Active while it has an active work order (not collected /
      delivered), Silent when it has none; Pending and Inactive stay manual. Today only Pending → Active happens (first
      work order). Likely a Cloud Function on work order changes, plus a one-off pass over existing jobs
- [ ] Production Firebase project (a completely new project). The current project stays as the dev environment,
      where testing with the Claude test accounts is safe. Target: in use at the laundry within a couple of weeks of
      the first demo (James, 2026-11-27)
- [ ] Production costs (James, 2026-11-27): one laundry first, then work out the cost per laundry before any scaling
      - Watch Firebase Usage (reads, writes, storage per day) from day one; a month gives the cost of one laundry
      - Budget alert on the production project (Google Cloud Billing), so a spike emails before it costs much
      - Keep reads light: screens load only what they need (e.g. only active work orders for the Clients counts)
      - SaaS later: account portals and multi-tenancy from James's FirePWA setup, once one laundry runs well
- [ ] Operator app (mobile wizards: counting, process steps, moving batches) and driver app
- [ ] Driver role; roles and permissions across screens and rules (from ReworkTasks), done as one big task.
      Includes who can see the Users list and other people's user pages. Admin → Roles is ready (2026-11-23): added
      roles are saved but can't be given to users or have their own permissions yet
  - [ ] Token roles for app access (James, 2026-11-23, not needed yet; useful when the other apps are built). Apps:
        Admin (this one), Laundry (maybe with Logistics in it) and Client. Three token roles: `admin`, `staff`,
        `client`, each deciding which apps a login can open. Today the functions already put the user's role on the
        token (`createUser` / `updateUser`), but the rules don't use it: they read the user document on each request
        (role changes take effect at once; one extra read per request). When doing it: a one-off script to set the
        claim on every existing user (older users don't have it); rules check `request.auth.token` like firebase-pwa
        (never trust a role stored in a document); end the person's sign-ins when their role or status changes so an
        old token can't linger (as `setUserPassword` does); editable permissions for added roles stay in `roles/{id}`
        (too big for a token), read only where they're checked
  - [ ] Each user record keeps a copy of its role's permissions from when the role was set, so changing a built-in
        role's permissions doesn't reach older users. Work them out from the role (and `roles/{id}`) instead, or
        update every user of the role when it changes
- [ ] Product stock and reordering; equipment maintenance records
- [ ] Supplier prices: vendors of type Supplier list their products and costs; a product's free-text supplier becomes
      a link to a vendor (James, 2026-11-15)
- [ ] Proof of delivery; delivery list in route order; QR codes on labels
- [ ] From ReworkTasks: lazy-loaded routes, forgot password, change password, user activity log, existing users'
      role claims, deploy and merge `rework` (James)
