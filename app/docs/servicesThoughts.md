# Services: thoughts and recommendations

*Claude, 2026-11-19, for James to read before the services and pricing review ("Before Phase 8" in Tasks.md).
Nothing here is built or decided yet. Numbers come from the dev database on 2026-11-19 (19 services, 25 items,
24 batches, 7 work orders).*

*Updated 2026-11-20 with James's answers (section 5): service names and versions are James's choice and don't matter
to the app; loads are always entered by staff; catalogue prices are the same for every client (discounts only through
quotes); folding isn't a separate step; everyone sees prices for now.*

The goal: staff should move through intake → counting → washing → ironing → packing → invoice **without thinking
about services at all**. They pick what they're holding (item, size, how many) and everything else follows. Services
and prices should only need attention for the exceptions, and in the office.

---

## In short

1. **The item says everything about how it's processed and charged, in one list.** Merge an item's prices and its
   default process into one "Services for this item" list. Each row says the service, how it's charged (in the load or
   per item), its price, and whether it's usual. This removes the mismatch between the two lists, which every
   item that has a default process shows today.
2. **A batch's services are worked out from its item lines, not kept by hand.** A batch's charges follow its lines.
   Staff change exceptions only: a "Charge by: load / kg / per item" switch, and adding or removing a service on a
   line.
3. **Loads are entered by staff, and never silently missing.** Each batch is charged on its own loads (a 2-load and a
   3-load batch can share a 5-load machine). The batch flags a per-load service with no loads entered. 4 batches have
   that today.
4. **Tidy the services catalogue.** Move the 7 delivery services to Delivery Zones (already proposed), and stop using a
   price of 0 to mean "not set". Which services to have is your choice. The structure in point 1 makes their names
   irrelevant to the app.
5. **Split the price unit from the price state.** A unit is *item / load / kg / m² / batch / order*. *Free* and *on
   quote* are not units: they are states of a price.
6. **Link each service to the steps it needs** (Wash & Dry → wash + dry; Roller Ironing → iron). A batch can then show
   "Next: Roller ironing", the Laundry app can list "waiting for ironing", and a batch can't be marked Ready with a
   step missing.
7. **Client Jobs can remember usual service changes** (e.g. "no ironing on pillow protectors"), so staff don't repeat
   the exception every week. *(Optional. Whether a batch is charged per load or per item is decided by the person
   entering the batch.)*
8. **The item line form only offers what makes sense**: the item's own services, with its usual ones ticked. It
   should never offer the whole catalogue.

The rest of this document explains each point, then suggests an order to build them in and lists the questions only
you can answer.

---

## 1. What's there today

**Services (`services`)**: name, category (8 kinds), status, in-house or outsourced, default vendor, and a list of
default prices, one per unit.

| Category | Services |
|---|---|
| Machine service | Machine Wash, Machine Dry, Wash & Dry, Wash, Dry & Fold |
| Ironing and pressing | Hand Ironing, Roller Ironing |
| Specialist cleaning | Carpet Cleaning (outsourced), Dry Cleaning (outsourced) |
| Specialist treatment | Waterproof Apparel |
| Logistics and storage | Collection, Delivery, Collection & Delivery (Free / Standard / Zone 1 / 2 / 3) |
| Cleaning / repair / other | Apartment Cleaning, Boat Cover Repair, Test Service |

**Items (`items`)**: each item has two separate lists about services:
- `prices`: service + unit + price (+ a price per size), e.g. Duvet Cover → Wash & Dry *per load*, Roller Ironing
  *per item* with 6 size prices.
- `defaultServiceIds`: the default process, in order. Only 2 of the 25 items have one (Duvet, Bath Mat), and both
  list *Wash, Dry & Fold*, which neither item has a price for.

**Batches**: `services` (charged on the whole batch: per load, per kg or per batch) plus `serviceIds` on each item
line (charged per item). When a line is added, the item's default process is split between them: a service is
treated as per load if it has *any* per-load price (`batchUnitFor`).

**Process steps** (wash, dry, hang dry, iron, treatment) and **wash recipes** are separate from services: nothing
links a service to the steps it needs.

**In use**: batches use *Wash, Dry & Fold per load* 8 times and *Wash & Dry per load* 5 times for the same kind of
work. Item lines use Roller Ironing 34 times and Hand Ironing 4 times. 25 of the 63 lines have no service at all.

---

## 2. Where the effort and the mistakes come from

1. **Two lists on the item that can disagree.** Example from the data today:
   - The Duvet's prices say *Wash & Dry, per item* (and Dry Cleaning per item). Its default process says
     *Wash, Dry & Fold*.
   - Adding a Duvet line puts **Wash, Dry & Fold per load** on the batch, because that service has a per-load price.
   - So the duvet is charged in the load, with a service it has no price for, and its per-item Wash & Dry price is
     never used.
   - Bath Mat has the same mismatch.

   It isn't about the services' names: any two services would do this.
2. **The batch guesses how a service is charged from the service, not the item.** Wash & Dry has prices per load,
   per kg and per item, so it always goes on the batch per load, even for a duvet priced per item. This is the
   Goldrush problem (WO-46). Its batch B5 "Crew" should be charged per item, and there's nowhere to say so.
3. **The batch keeps its own service list by hand.** Adding a line adds its batch services, but removing the last
   towel never removes Wash & Dry, and editing a line never changes the batch. The two drift apart.
4. **Missing loads go unnoticed.** Loads are entered by staff (as intended), but nothing points out when a per-load
   service has none: 4 batches today.
5. **The item line form offers every per-item service in the catalogue**, not the item's own. Hand Ironing for a
   towel is one tap away, with no price behind it.
6. **Delivery in the services list.** The catalogue has 7 delivery services, which appear wherever services are
   picked. *(Having several laundry services such as Wash & Dry and Wash, Dry & Fold is fine: James, 2026-11-20.)*
7. **0 means two things.** Roller Ironing's default price is 0 (not set), Hand Ironing 0, Dry Cleaning 0, and
   per-quote services carry a 0 price. The app can't tell "free" from "nobody has set it".
8. **Services don't connect to the work.** Nothing knows that Roller Ironing needs an iron step. So the app can't
   say what's left to do for a batch, or warn that a batch charged for ironing went to packing without one.

---

## 3. Recommendations

### A. The item is the one place that says how it's processed and charged *(biggest win)*

Replace `prices` + `defaultServiceIds` with one ordered list, **Services for this item**:

| Service | Charged | Price | Usual | |
|---|---|---|---|---|
| Wash & Dry | in the load | (the load price) | ✓ | |
| Roller Ironing | per item | €1.20 (King €1.50, Superking €1.80) | ✓ | |
| Stain treatment | per item | €3 | | ← offered, not usual |

- **Charged** is either *in the load* (washed with other items and charged on the batch's loads or kg) or *per item*.
  This replaces guessing from the service's units.
- An item can offer the same service both ways when that's real. For example, a duvet can have Wash & Dry *per item*
  €5 and *in the load*. One of them is marked usual.
- **Usual** rows, in order, are the default process. Because the default process can only be made of rows that have
  prices, the mismatch can't happen.
- The item page shows the item as a flow: *Wash & Dry → Roller Ironing*. It warns about a usual service with no
  price.
- **Migration** is mechanical: today's prices become rows. Default-process services become Usual (with a warning if
  there's no price). Items with neither get a suggestion from their category, which you confirm.

### B. A batch's charges follow its item lines

- Each item line keeps its services **with how each is charged** (copied from the item when the line is added):
  `{ serviceId, charged: 'load' | 'item' }`.
- The batch's **in the load** services are **worked out** from its lines, not stored by hand. The batch shows:
  - **In the load (2 loads)**: Wash & Dry, from duvet covers, sheets and pillow cases
  - **Charged per item**: Roller Ironing × 34, Wash & Dry × 4 (duvets)
- **Charge by: load / kg / per item** on the batch, chosen by the person entering it (e.g. Goldrush's B5 Crew). *Per
  item* turns in-the-load lines into per-item lines using the items' per-item prices. Lines with no per-item price
  are flagged.
- Removing the last line that needs Wash & Dry removes it from the batch automatically.
- Batch-only services that no item brings (rare: e.g. a "Rush" surcharge, or a per-batch price) stay possible as an
  **extra** on the batch.
- A **price preview** on the batch: each charge, its price and where the price came from, with "no
  price" flagged. This is the start of Phase 8's charge lines, so it doesn't need building twice.

### C. Loads and weight: entered by staff, never quietly missing

- **Loads** are entered by staff, and each batch is charged on its own loads even when it shares a machine (a 2-load
  and a 3-load batch in a 5-load machine). The app doesn't calculate them (James, 2026-11-20).
- **Weight** is entered when the batch is charged per kg.
- The batch flags a missing number where it matters: "Wash & Dry per load: loads not entered", on the batch, its card
  and the work order. The batch never shows a charge that's quietly missing its quantity.

### D. Tidy the services catalogue

| Now | Suggested |
|---|---|
| 7 delivery services (Collection, Delivery, C&D Free / Standard / Zone 1–3) | **Delivery Zones** in Setup (workflow.md §14 proposal); the trip's charge comes from the zone. Services keep none of them |
| Laundry services (Wash & Dry, Wash, Dry & Fold, Machine Wash, Machine Dry…) | James's choice; he's still trying versions. Nothing in the app depends on their names |
| Test Service, Apartment Cleaning, Boat Cover Repair | Test services. Apartment Cleaning and Boat Cover Repair would be **outsourced** if kept |
| 8 categories | Optional: group by how they're used, **Laundry** (in the load), **Finishing** (ironing, per item), **Specialist** (treatment, waterproofing), **Outsourced** (dry cleaning, carpets), **Other / on quote**. Pickers then show only the groups that make sense where they're used |

Also: the item category **service** has no items. Remove it so items are only things that get laundered.

### E. Units and prices

- **Unit** = what's counted: *item, load, kg, m², batch, work order (fixed)*. (`per_km` goes with delivery zones.)
- **Price state** = *price* (a number), *free*, or *on quote*. No price at all means **not set** and is flagged, never
  shown as €0.
- So "Collection: free" and "Boat Cover Repair: on quote" stop pretending to be units. Phase 8 can then tell a
  genuinely free line from a missing price.
- **Size prices**: keep them. The item shows a small grid (Single / Double / King / Superking) instead of a list,
  because that's how a price list is read.

### F. Link services to the process

- Each service lists the **steps it needs**: Wash & Dry → wash, dry (or hang dry). Roller Ironing → iron. Stain
  treatment → treatment. Dry Cleaning → *sent to vendor*. (Folding isn't a separate step: James, 2026-11-20.)
- With that, each batch knows its **remaining steps**:
  - The batch card says "Next: Roller ironing".
  - The Machines and Laundry screens can list "waiting for ironing (6 batches, 140 items)".
  - Starting an iron step can pre-select the batches waiting for ironing.
  - Moving to Packing with a step missing asks "Roller ironing wasn't recorded. Pack anyway?"
- This is also what time tracking (Phase 13) needs, to compare the labour to the price of each service.
- This is a small addition (one list per service) that connects Phases 4, 5 and 8.

### G. Client Job defaults *(optional)*

- **Charge by** is decided by the person entering the batch (see B), not stored on the client.
- **Service changes** on the Client Job, the same way as wash recipes: "this client: no ironing on pillow
  protectors". They're applied when lines are added, so staff don't repeat the exception each week.
- Prices: the catalogue is the same for every client; a quote can offer discounted prices (James, 2026-11-20). Phase 8
  quotes slot into the same lookup (quote price → item price → service default). Nothing about how a batch is built
  needs to change for that.

### H. Screens: as few decisions as possible

- **Item line form** (with the "quicker counting" ideas already in Tasks.md):
  - Only the item's own services are shown, with the usual ones ticked.
  - Anything else goes under "Other service…", which warns when the item has no price for it.
  - Remembered category and size, − / + quantity, and "Add and next".
- **Batch page**: a "Services" summary sentence instead of a form: *"Wash & Dry in the load (2 loads) · Roller
  Ironing on 34 items"*, with Edit for the exceptions.
- **Prices**: everyone sees them for now. Who sees what is for the permissions pass later.
- **Short names** for services on cards and labels (W&D, WDF, RI, HI), set on the service. This saves space on phone
  cards and package labels.
- **Copy from previous work order** (already built) brings the services and charge settings along. For regular
  clients, that means almost no service choices at all.

### I. Small clean-ups along the way

- Remove `WorkOrder.serviceIds` (only 2 old work orders use it; batches replaced it) and the old `DefaultServices`
  type name.
- Fill in or flag zero default prices (Hand Ironing, Roller Ironing, Dry Cleaning, Waterproof Apparel).
- Item drying: 18 of the 25 items have no drying method. Set it from the category (towels and bed linen tumble, clothing as
  marked) and confirm the exceptions.
- A **catalogue check** page (Setup): items with no usual services, usual services without prices, services no item
  uses, and items priced for a service that's inactive. It's a list to work through rather than surprises during a
  busy morning.

---

## 4. Suggested order (small parts, as with the other phases)

| Part | What | Why first |
|---|---|---|
| **a** | Item "Services for this item" (A), with the migration and the catalogue check page | The single source of truth; fixes the default-process mismatch |
| **b** | Item lines store how each service is charged; batch services worked out from lines; Charge by switch; extras; missing loads / weight flagged (B, C) | Fixes Goldrush; removes the drift |
| **c** | Price states (free / on quote / not set) and the batch price preview (E) | Phase 8 needs to tell free from missing |
| **d** | Services → steps, "Next:" on batches, waiting lists, packing check (F) | Makes the flow visible; builds on Phases 5 and 6 |
| **e** | Quicker counting form (H); optional Client Job service changes (G) | Fewer choices at the counting table |
| any time | Delivery Zones out of services (with Phase 9); your own service tidy-up | Not needed by the parts above |
| then | Phase 8 charge lines and quotes, built on the batch price preview | Prices plug into a structure that's already right |

Each part stands on its own and can be tested on the Goldrush and Villa Sol work orders.

---

## 5. Answers (James, 2026-11-20)

1. **Service names and versions** (Wash & Dry, Wash, Dry & Fold…) don't matter to the app. What matters is where a
   service is used and how it's charged. James is still adding and removing versions while testing.
2. **Per load or per item**: assumed to be chosen by the person entering the batch (B5 "Crew" in Goldrush is per
   item). *To confirm.* Also still open: can one batch mix per-item and in-the-load lines? (Assumed yes.)
3. **Loads** are entered by staff. Each batch is charged on its own loads, even when batches share a machine (a
   2-load and a 3-load batch in a 5-load machine). The app doesn't calculate loads.
4. **Prices** are the same for every client, unless a quote offers discounted prices.
5. **Folding** isn't a separate service or step.
6. **Apartment Cleaning and Boat Cover Repair** were added for testing; they would be outsourced services.
7. **Prices** are seen by all users for now; permissions come later.

---

## 6. What I'd keep as it is

- **Batches and sub-batches** as the unit of processing: they map well onto how the laundry works.
- **Process steps and wash recipes** separate from services. Services are what's *sold*; steps are what's *done*. F
  links them without merging them.
- **Outsourcing**: services say in-house or outsourced, with a default vendor and vendor prices. That's the right
  shape; Phase 8 adds the margin.
- **Size prices on items**: the right level of detail for linen.
- **Charge lines storing their own price** (Phase 8 plan), so catalogue changes never rewrite old work orders.
