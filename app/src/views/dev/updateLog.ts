// The update log shown on Dev → Updates. Add a new day at the TOP before each commit.
// Written for people using the app (not developers): what changed and where to find it.

export interface UpdateItem {
  area: string; // Where in the app, e.g. "Client Jobs"
  text: string;
}

export interface UpdateDay {
  date: string; // "2026-11-28"
  items: UpdateItem[];
}

export const updates: UpdateDay[] = [
  {
    date: '2026-12-14',
    items: [
      {
        area: 'Bookings',
        text: 'New under Customers: bookings for laundry coming in. Add one for a client or someone new, with the day, pickup or drop-off, how it goes back, the address and details. Each booking has its own page to confirm, complete or cancel it, and for notes. Bookings from the Client App and our website will come later.',
      },
      {
        area: 'Batches',
        text: 'Items in a batch have an optional Description, e.g. “Blue silk, pearl buttons”. Add it when adding or editing an item, in the admin app or the Laundry App’s Inspection (under the quantity). It shows with the item on the batch, and when splitting items off, reporting an issue or checking them back in from a vendor.',
      },
      {
        area: 'Labels',
        text: 'Vendor labels can be printed as soon as a batch is To vendor, before it’s sent: in the Laundry App’s Labels, and on the work order and batch pages. Until the vendor is chosen, they show the usual vendor for the batch’s services.',
      },
      {
        area: 'Laundry App',
        text: 'Labels is ready: choose an active work order, then Intake, Vendor, Package or Stained, and print all its labels or just the ones you tap. Change design prints them with another design, only for that printing.',
      },
      {
        area: 'Laundry App',
        text: 'Outsourcing now lists the batches waiting to go to a vendor and the ones at a vendor, with who has them and when they’re due back. A batch at a vendor opens its own page with its details and items, and Back from vendor: count what came back, then ready to pack or our ironing, as in the admin app. Report an issue saves a stain, damage or wrong count to the batch’s notes.',
      },
      {
        area: 'Laundry App',
        text: 'Inspection: the Outsourcing button is now called Outsource.',
      },
      {
        area: 'Items',
        text: 'An item is now either washed here or sent to a vendor, not both: ticking an in-house machine service (e.g. Wash & Dry) unticks any outsourced service (e.g. Dry Cleaning), and the other way round. Ironing goes with either. This is in a batch’s items, the Laundry App’s Inspection, and the Usual services in Setup → Items, which item sets use.',
      },
      {
        area: 'Outsourcing',
        text: 'A batch → Outsourcing: Back from vendor replaces It’s back and Checked. Count each item that came back and say whether they need our ironing: the batch then moves on to Dried, ready to pack, or Ready to iron, never back to washing. If some are still at the vendor the batch waits for them, or say they’re not coming back.',
      },
      {
        area: 'Outsourcing',
        text: 'While a batch is at a vendor, its items can’t be returned, split or changed and its status can’t be changed by hand, so nothing is left showing as overdue after it has come back. Once back, items wait in their sub-batch until the main batch is dried or ironed, or can be packed on their own.',
      },
      {
        area: 'Outsourcing',
        text: 'What was sent to a vendor is now kept: the items, vendor, dates and cost show on the sub-batch (also once it’s Rejoined), its main batch and the work order. A Rejoined sub-batch also shows which items went back.',
      },
      {
        area: 'Laundry App',
        text: 'Machines now opens straight onto a list of every machine, grouped by type (washers, dryers, irons), with how many batches are queued and whether it’s Free, Running or Out of service. The page to choose washers or dryers has gone.',
      },
      {
        area: 'Laundry App',
        text: 'Each machine has its own page: its queue, with the same buttons as in Washing, Drying and Ironing (start, finish, Auto Run on washers and dryers, change the order or move a batch), then its details: status, model, capacity, last service, next one due and latest note.',
      },
      {
        area: 'Laundry App',
        text: 'Machine page → Record servicing: a short wizard for a service, repair or inspection, done in-house or by a machine service vendor. It shows in the machine’s Servicing in the admin app.',
      },
      {
        area: 'Laundry App',
        text: 'Machine page → Report a problem: for trouble with the machine itself (won’t start, error code, leaking, not heating…). It’s saved in the machine’s notes with who reported it.',
      },
    ],
  },
  {
    date: '2026-12-13',
    items: [
      {
        area: 'Stock',
        text: 'Work → Stock: the search and filter panel now has a Type filter (detergent, softener, bleach…), next to the Stock filter.',
      },
      {
        area: 'Client App',
        text: 'Client App → Laundry Tracker (was “Where’s My Laundry?”) is now live. It lists the client’s active orders with their status, soonest due first. Opening an order shows its details (received, due, ready), a progress bar of its steps, and the items counted so far. Batches are not shown.',
      },
      {
        area: 'Client App',
        text: 'Client App → Client Jobs is now live. It lists the client’s jobs in three groups: Pending (new jobs waiting for their first order), With active orders and No active orders. New job adds one with just its name and type, saved as Pending; no order is made. A Pending job has a Delete job button; once it has an order it can’t be deleted. Opening a job lists all of its work orders, active first, then completed ones, newest first. Opening an order shows the same page as the Laundry Tracker for now; more details will be added later.',
      },
      {
        area: 'Client App',
        text: 'Client App dashboard: Client Jobs and Laundry Tracker now come first, above the sections still to come. Both are also in the menu (and the phone’s bottom bar), under Client Dashboard.',
      },
      {
        area: 'Machines',
        text: 'Machine page → Servicing: Done by now lists only In-house and vendors of type Machine service & repair. A record already done by another vendor keeps it.',
      },
      {
        area: 'Products',
        text: 'Products are now what we use, without a brand, e.g. Oxi Blanco Gel: Brand and Supplier have gone from a product’s details, the Products list and its search. The brand and supplier each product had are kept in a note on it. Brands, suppliers and stock come next: any brand we buy of a product will count towards that product’s stock, so wash recipes only need the product.',
      },
      {
        area: 'Setup',
        text: 'New Setup → Suppliers, under Vendors: where we buy products, from a supermarket to a company that delivers. A supplier has its details and NIF, phone, email, website and address, its contacts (the people there, e.g. a sales rep), how we usually buy (we go to the shop, or they deliver) and pay, and notes. Mercadona and Eroski, which were vendors of type Supplier, moved across; that vendor type is gone, so Vendors are only who we send work to or who services the machines. Contacts can now be linked to a supplier too. Their prices come with the stock.',
      },
      {
        area: 'Products',
        text: 'Product page → Brands: the brands and packs we buy of a product, e.g. Oxi Blanco Gel → Bosque Verde 5 L bottle, with how much is in one pack (5000 ml), an optional barcode, and Inactive for ones we no longer buy. Under each brand is every supplier’s current price, what it comes to per litre, kilo or capsule, and which is the cheapest, so brands and suppliers can be compared. A price can be added from here too. The Products list shows each product’s brands and can be searched by brand.',
      },
      {
        area: 'Setup',
        text: 'Supplier page → Prices: what the supplier charges for one pack of each brand, without IVA, and from which day. Each shows the cost per litre, kilo or capsule and the change from their last price. A new price doesn’t overwrite the old one: History lists every price they’ve charged, for comparing over time. A price entered by mistake can be fixed or deleted there.',
      },
      {
        area: 'Stock',
        text: 'New Work → Stock: how much of each product we have, worked out from the last stock take, plus the deliveries since, minus what washing has used since (the amounts recorded on each wash). Usage comes off the oldest delivery first, as in the laundry, so each product shows what’s left of each brand, about how many days it will last, and what it’s worth. Products at or under their reorder level show as Low, first in the list and on the home page. Record a delivery (supplier, invoice, packs of each brand and the price per pack, filled in from the supplier’s prices; a different price can be saved as their new price) or a stock take (packs of each brand on the shelf, part packs too, next to what the app expects) from the Stock page. A wash with no amount, or one in another unit, is listed so it can be put right.',
      },
      {
        area: 'Products',
        text: 'Product page → Stock: what’s on the shelf, delivery by delivery in the order they’ll be used, what was used since the last stock take, a reorder level, and a stock take for just this product. Supplier pages list their deliveries, and one can be recorded there too.',
      },
      {
        area: 'Products',
        text: 'Product page → Brands: each brand now shows the pack first, e.g. Ariel Pods Floral Fresh (19 capsules), with the brand name under it. When two or more prices are equally the cheapest (per litre, kilo or capsule), all of them are marked Cheapest. Stock lists name the pack as well as the brand, e.g. White & Color Detergent Capsules (Bosque Verde), as a product can have several packs of one brand. Copying a product now copies its brands too (not their prices or stock).',
      },
      {
        area: 'Stock',
        text: 'Shopping list: each supplier has a list of what to buy, which becomes the order. On the Stock page, the cart next to a product adds it: choose the pack and the supplier (with their prices, cheapest first) and how many, suggested to get back over the reorder level. The Shopping list section below shows each supplier’s list with its prices and total, whether we collect it or they deliver, and who asked for what. Mark it as ordered (or ready to collect), then Received (or Bought) opens the delivery already filled in from the list, so the stock goes up in one step and the list is cleared (the delivery is the record).',
      },
      {
        area: 'Stock',
        text: 'Work → Stock is now a list of products like the other pages (cards, tiles or table, with search and a filter for Low, counted or not counted yet), Low first. Each card shows what’s left of each pack, the days left and value, and has a cart button to add the product to a shopping list. The menu button at the top opens the Shopping list and Deliveries (record a delivery there) on their own pages, and the Stock take with the recent stock takes. Adding to a shopping list now starts with the supplier (only those that sell the product, cheapest first), then the packs that supplier sells, in the admin app and the laundry app: whoever goes shopping can build the list for the one shop they’re going to.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Delivery in: once the supplier is chosen, if they have a shopping list there’s a Fill in from the shopping list button. It fills in the packs from the list (anything different can still be changed), and saving the delivery clears that list (the delivery is the record). Don’t use the list unlinks it again. Step 2 now only shows the packs that supplier sells (all packs when they have no prices yet), with no Other brands section.',
      },
      {
        area: 'Stock',
        text: 'Stock → Deliveries → Record a delivery: the brand lists only show what the chosen supplier sells (all brands when they have no prices yet), and are ready once the supplier is chosen. If that supplier has a shopping list, Fill in from the shopping list fills in the brands, packs and prices from it; anything different can still be changed, and saving the delivery clears the list.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inventory (replaces the Delivery in tile, which is now inside it): every product’s stock, Low first. Tap a product to see what’s on the shelf of each pack and what’s already on the shopping list, and to add it to the list: choose the pack (the cheapest marked), the supplier (with prices) and how many. The Shopping list screen shows each supplier’s list; the admin app does the ordering, and once ordered, Received or Bought puts it in stock with Delivery in, already filled in, and clears the list.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Delivery in: staff record products arriving. Choose the supplier, tap in how many packs of each brand came (the brands that supplier sells first, the others under Other brands), check, add the delivery note number if there is one, and Save. It’s saved with today’s date and who took it in, at the supplier’s current prices, and the stock goes up straight away.',
      },
    ],
  },
  {
    date: '2026-12-12',
    items: [
      {
        area: 'Machines',
        text: 'Machines are now their own records, separate from Setup → Equipment. A machine has its own name (e.g. Washer 3), its equipment, its status (Available or Out of service), its queue and Auto Run, its notes and a new Servicing section. Its type, capacity and programs come from its equipment, so several machines can share one equipment setup without copying anything. Add a machine with + on the Machines page, or from an equipment’s page. The existing equipment became machines with the same names, so all washing, drying and ironing history still shows against the right machine.',
      },
      {
        area: 'Machines',
        text: 'Machine page → Servicing: record each service visit, repair or inspection, with the date, who did it (a vendor, or in-house), what was done, the cost without IVA, their invoice or reference, and when the next service is due. The page shows the next due date, and says when it’s overdue. Vendors have a new type, Machine service & repair, which is listed first.',
      },
      {
        area: 'Setup',
        text: 'Setup → Equipment now holds the kinds of machine and their setup (type, make, model, capacity and programs). Status and notes have moved to each machine. An equipment’s page lists the machines that use it, and equipment used by a machine can’t be deleted.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: a new Add a batch set button, next to Add a batch, both when starting a new order and when continuing one. Choose the set (one at a time), then say which bags each of its batches came from, one page per batch. Tap any number of bags, e.g. a master cabin in two; a bag already given to another batch says which. When the set has as many batches as the order has bags, batch 1 starts on bag 1, batch 2 on bag 2 and so on, so only the differences need changing. Then check and add: each batch starts at Sorting with its items already counted. When starting a new order they join the list and are saved with the others at Create.',
      },
      {
        area: 'Setup',
        text: 'New Setup → Batch Sets, under Item Sets: saved groups of batches with their items, e.g. “5 cabin motor yacht” with a batch per cabin (Master Cabin: Super King Duvet × 1, Super King Fitted Sheet × 1, Pillow Cover × 4, and so on). A set can hold one batch or several. On a set’s page, Batches lists each batch in order with a name, an optional colour and its items; items can be typed in or filled from an item set. Sets can be copied, set to Inactive or deleted, and have notes.',
      },
      {
        area: 'Work Orders',
        text: 'Work order → Batches: a new Add from a batch set button. Choose a set, check the preview (B1 Master Cabin…), then add all its batches in one go, each with its items already counted with the items’ usual services. The batches are copies, so changing the set later doesn’t change them. The laundry app comes next.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → starting a new order (Step 3, Batches): Add a batch is now a large card button, like the other pages, under the order’s details. Next to it is a new Report an issue button, which notes the issue on the work order, as when continuing an order. Before any batches are counted there are no items to choose, so the issue steps skip that step.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In → New Order: a third option, From a quote, next to New work order and Clone. It only shows when the client has a quote the job’s order can start from (Accepted and not expired). Choose the quote, then go through the usual steps. As in the admin app, the quote’s expected items are copied to the new work order, and a one-off quote is linked to it. The check step shows which quote it starts from.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Work Orders: fixed the page failing to open when a work order has no due date. Lists sorted by due date (Work Orders, and Inspection’s New and Continue lists) now put an order without one at the end.',
      },
    ],
  },
  {
    date: '2026-12-11',
    items: [
      {
        area: 'Apps',
        text: 'Laundry app → Packing → Packages & labels: Add a package and Change label design are now large buttons, like the other stages, under the batch’s items and above its packages. The Split batch button is gone from this page: a batch is split in To pack, before it joins the packing queue.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In: a new Services step before counting the bags and items, to choose the services the client has asked for (tap any number, grouped by category). It’s optional: Skip goes on without any. It’s in both booking in a Scheduled order (its services already chosen in the admin show ticked) and a new Drop-off now order. The services are saved on the work order (the admin work order’s Services section) and shown with the order’s details.',
      },
      {
        area: 'Batches',
        text: 'The packing queue is now in the admin app too, as in the Laundry app. A Dried batch with no ironing, or an Ironed one, has Add to packing queue in its Workflow section; once it’s in, Workflow shows its place in the queue and how many packages it has, with Complete: Ready and Take out of queue (back to Dried or Ironed). A new Packing queue page (the list button at the top of Batches) shows the whole queue, first to pack at the top: move batches up or down, take them out, open one for its packages and labels, or Complete it.',
      },
      {
        area: 'Batches',
        text: 'Ironing checks on the admin batch page, as in the Laundry app: after splitting a Ready to iron batch, whichever part has no ironing left moves to Dried (for Packing) by itself. A Ready to iron batch with no ironing on it shows Move to Dried in its Workflow section, and a Dried batch that needs ironing shows Move to Ready to iron.',
      },
      {
        area: 'Machines',
        text: 'Each machine now has its own page (Machines → a machine) instead of opening its Setup → Equipment page: what it’s doing now (with Finish), its queue, its details and programs to read, and its notes. Details and programs are still changed in Setup → Equipment (the gear button on the machine’s page), and an equipment page has a button to open its machine. Notes moved from the equipment page to the machine’s page; existing notes are kept.',
      },
      {
        area: 'Machines',
        text: 'Machines now show their queues, as in the Laundry app. Each washer, dryer and iron says how many batches are queued (and a Queue column in the table view); open one to see its queue in order, move a batch up or down, move it to another machine (choosing its cycle, and for a wash the recipe) or take it out of the queue, Start the next batch, and turn Auto Run on or off (washers and dryers). Finishing a machine that’s on Auto Run also stops Auto Run.',
      },
      {
        area: 'Batches',
        text: 'The batch page has a new Workflow section above History, with everything to move the batch on: anything running now (with Finish), its queue (Start, Take out of queue), Add to queue, and the buttons to start a wash, dry, hang dry, iron or treatment. History now only records what’s been done (each step can still be edited or deleted there).',
      },
      {
        area: 'Batches',
        text: 'A batch’s History section now has Add to washing queue (Counted batches), Add to drying queue (Washed) and Add to ironing queue (Ready to iron), as in the Laundry app. Choose the machine (with how many batches are already queued on each), its cycle, the loads, and for a wash the recipe (the one suggested for the batch’s items first) and products (the recipe’s amounts × the loads, changeable). The batch then shows in that queue, where Start wash (dry, ironing) uses what was chosen.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → a batch’s Count items page: Add an item, Add a set, Split items off and Send to vendor are now cards above the items, with a new Report an issue card (noted on the batch, as on the Washing, Drying, Ironing and Packing batch pages).',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Continue an order: Add a batch is now a card, next to a new Report an issue card. Reporting an issue there works as on the batch pages (Stained item, Damaged item, Wrong count or Other, then which items from any of the order’s batches, and a comment), but the note goes on the work order, e.g. “Issue reported in Inspection: Wrong count (missing) · 1 × Pillow Case · B2 · by Maria”.',
      },
      {
        area: 'Work Orders',
        text: 'Work orders now have a Notes section (at the bottom of the work order page), where issues reported in the Laundry app’s Inspection are shown. Notes can also be added there by hand.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Add an item: a new optional Group step after the quantity, e.g. the room it came from. It offers the batch’s groups so far, then the usual names, or type your own; Skip leaves it without a group. A batch’s items are now listed under their groups (as on the admin batch page), so items added with a set show under the set’s name.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Continue an order: when the items counted in the batches differ from the work order’s items count (or it isn’t set yet), a “Set the work order’s items to …” button shows above Done, as on the admin work order’s Bags and items. It shows again whenever a batch is counted, corrected or added and the total changes.',
      },
      {
        area: 'Outsourcing',
        text: 'A batch’s Vendor label now asks how many labels to print, one for each bag or package going out (numbered 1/3, 2/3… on a design that shows the count), as in the Laundry app’s Send to vendor.',
      },
    ],
  },
  {
    date: '2026-12-10',
    items: [
      {
        area: 'Work Orders',
        text: 'New work order: “How does it arrive?” now has Scheduled drop-off as well as Drop-off now and Arrange pickup, as in the Laundry app. For a scheduled drop-off or a pickup, choose the day it arrives: a pickup’s collection trip gets that date, and the due date counts the usual turnaround from that day (until you change it). There’s now an Items count next to Bags; a drop-off now needs bags, items or both.',
      },
      {
        area: 'Work Orders',
        text: 'The work order’s Dates section shows the drop-off or pickup day, and Edit dates can change it. Received now records who received it: the signed-in user, when the order is created as a drop-off now or its status is changed to Received (in the Laundry app it’s still the staff member).',
      },
    ],
  },
  {
    date: '2026-12-09',
    items: [
      {
        area: 'Apps',
        text: 'Laundry app: Report an issue on the Washing, Drying, Ironing and Packing batch pages, after Split batch. Staff choose Stained item, Damaged item, Wrong count (missing or too many) or Other (with the reason), then which items and how many (or none), and can add a comment. For now it’s saved as a note on the batch, seen on the admin batch page, e.g. “Issue reported in Washing: Stained item · 2 × King Duvet Cover · by Maria”.',
      },
      {
        area: 'Batches',
        text: 'New split reason Rewash (in the Laundry app’s split steps and the admin’s): the items split off go into a sub-batch at Counted, ready to go into a wash queue again.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Packing: a batch can now be split, from To pack and while it’s in the packing queue (Split batch on its Packages & labels page), e.g. for a stain found when folding (Stain treatment) or items to wash again (Rewash).',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Batches: Iron queue and Ironing batches now open Ironing → Machines, and Ironed batches open Packing’s batch page, to add them to the packing queue. Packing batches open the Packing queue, and To vendor batches open their page in Inspection, with Send to vendor.',
      },
      {
        area: 'Apps',
        text: 'New batch status Ready to iron. When a batch’s drying finishes (dryer, hang drying or Auto Run), it goes to Ready to iron if it needs ironing (an in-house Ironing & Pressing service on an item or the batch), or to Dried if not; Dried now means dried and ready for folding and packing. The Laundry app’s Ironing section lists Ready to iron batches and Packing lists Dried and Ironed ones, so staff can see from the status where a batch goes. In the Batches list, Ready to iron batches open Ironing’s batch page and Dried ones open Packing’s. After a split in Ironing, a part with no ironing left moves to Dried by itself; a batch whose services no longer match its status offers a one-tap move (Move to Dried, or Move to Ready to iron).',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Batches: Washed batches now open Drying’s batch page (add to a drying queue, hang dry, or split). Dry queue and Drying batches open Drying → Machines, and Hang drying batches open Hang drying.',
      },
      {
        area: 'Batches',
        text: 'New batch status Hang drying, between Drying and Dried. Starting a hang dry (in the Laundry app or the admin) now sets it instead of Drying, so Drying means in a dryer. Finishing a hang dry moves the batch to Dried, as before.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Ironing now only offers dried batches that need ironing: ones with an in-house Ironing & Pressing service on any of their items or on the batch. Dried batches with no ironing (e.g. towels with Wash & Dry only) go to Packing instead; the Dried list says how many, and opening one says it needs no ironing. A batch with only some items to iron can be split there, so the rest goes to Packing.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Packing (on the Dashboard and in the menu): To pack lists the Ironed batches and the Dried ones that need no ironing, by work order; a batch is added to the packing queue from there. The Packing queue shows every batch at Packing in order: move one up or down, take it out (back to Dried or Ironed), open Packages & labels, or Complete it. Packages & labels lists the batch’s packages (the same ones as on the admin batch page), where packages can be added, changed or removed (e.g. Superking Set × 2, or a stain that can’t be removed) and their labels printed. Complete marks the batch Ready (asking first, and warning when it has no packages); the work order goes Ready when all its batches are. Change label design opens a popup to choose the batch’s package and stained label designs, as on the admin batch page.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Batches (and a work order’s batches): batches now open where their next step is done. Counted batches open Washing’s batch page (add to a wash queue, or split); Wash queue and Washing batches open Washing → Machines. Sorting batches still open Inspection’s item count, and Counted batches in Inspection still open the item count. Opening one needs the timeclock, as before.',
      },
      {
        area: 'Apps',
        text: 'Laundry app: on the Washing, Drying, Ironing and Packing batch pages, the batch’s item list is now above the buttons (split, add to a queue), so it’s seen first.',
      },
      {
        area: 'Apps',
        text: 'Laundry app Dashboard: the work steps now run Booking In, Inspection, Washing, Drying, Ironing, Packing. Treatment, Machines, Logistics and Outsourcing are in their own section below, with two new placeholders: Labels and Billing.',
      },
      {
        area: 'Batches',
        text: 'Fix: a batch waiting in an iron queue now shows that queue, with Start ironing, in its History on the admin batch page.',
      },
    ],
  },
  {
    date: '2026-12-08',
    items: [
      {
        area: 'Batches',
        text: 'New batch statuses Iron queue and Ironed. A Dried batch put in an iron’s queue is at Iron queue; starting the ironing moves it to Ironing, and finishing it moves it to Ironed, ready for packing. Taking a batch out of an iron queue sends it back to Dried. The batch History in the admin shows an iron queue with Start ironing.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Ironing (on the Dashboard and in the menu): Dried lists the dried batches by work order. A batch can be split or added to an ironing queue (roller or hand iron, then its program, with pinned programs first). Machines shows each iron with what’s running and its queue: change the order, move to another iron or take out of the queue, Start and Finish. Hand ironing will be looked at in more detail later.',
      },
      {
        area: 'Batches',
        text: 'New batch status Dried, between Drying and Ironing. When a dryer or hang drying step is finished, its batches still at Drying move to Dried (a batch drying in several loads waits until its last one finishes). Taking a batch out of a dry queue sends it back to Washed.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Drying (on the Dashboard and in the menu): Washed lists the washed batches by work order. A batch can be split (e.g. items to hang dry), added to a drying queue (dryer, cycle with pinned programs first, loads), or hung to dry straight away. Machines shows each dryer with what’s running and its queue, with the same controls as the washers: change the order, move to another dryer or take out of the queue, Start, Finish and Auto Run. Hang drying lists every batch hanging, with who hung it and when, and a Finish button that moves it to Dried.',
      },
      {
        area: 'Apps',
        text: 'Laundry app: the batch pages under Washing → Counted and Drying → Washed now list the batch’s items with how many of each, below the buttons.',
      },
      {
        area: 'Equipment',
        text: 'Machine programs have two new settings. Cycle is the name of the cycle on the machine itself, so a program can have our own name (e.g. Quick Bedding) and still say which cycle to select (Rapid); it shows as “Quick Bedding (Rapid)”. Up to 5 programs per machine can be pinned with the pin button in Edit programs; pinned programs show first, with a pin, on the machine’s page and card. The Laundry app will use the pinned programs next.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Washing: when choosing the cycle for a washing queue (adding a batch, or moving it to another machine), only the machine’s pinned programs are shown, with a Show other programs button for the rest. Machines with no pinned programs show them all, as before. Programs show with the machine’s cycle name when it differs, e.g. “Quick Bedding (Rapid)”.',
      },
      {
        area: 'Batches',
        text: 'New batch status Washed, between Washing and Dry queue. When a wash is finished (Finish in the laundry app or on the batch page, an end time added to the wash, or a wash logged as already done), its batches still at Washing move to Washed, ready to go into a dry queue. Taking a batch out of a dry queue now sends it back to Washed.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Washing → Machines: each washer with what’s running in it and its queue, in order. Move a batch up or down to change which goes first, or move it to another washer (it joins the end of that queue). Start starts the batch at the top of the queue, using the machine, cycle, recipe and products saved when it was queued, with you as who did it; the batch moves to Washing. Finish ends the machine’s wash.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Washing → Machines, moving a batch: the move popup now also has Take out of queue, which sends the batch back to Counted. Moving to another washer asks for that machine’s cycle and the wash recipe (the one chosen before is first), so the wash details are no longer lost. Keeping the recipe keeps its products; choosing another one works its products out again for the batch’s loads. The popup lists are one per row.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Washing → Machines: new Auto Run button on each washer. It starts the batch at the top of the queue (or waits for the wash already running), and from then on the server finishes each wash at its expected end time, waits a minute and starts the next batch in the queue, with the person who turned it on recorded as the operator. It keeps going with every screen off. It stops by itself when the queue is empty, when a cycle has no time set (that wash is started and then finished by hand), or when the machine is out of service; the machine shows when and why it stopped. Stop Auto Run, or Finish (which also stops it), can be pressed at any time.',
      },
    ],
  },
  {
    date: '2026-12-07',
    items: [
      {
        area: 'Batches',
        text: 'Two new batch statuses: Wash queue (waiting for a washing machine) and Dry queue (waiting for a dryer, used later). A queued batch keeps what was chosen for it: the machine, its cycle, the wash recipe, the products and the loads. Starting the wash moves it on to Washing and clears the queue.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Washing → Counted: tap a batch for Split batch (the same split wizard as Inspection) or Add to washing queue, a new wizard: machine (washers in service, with how many batches are already queued), cycle (the machine’s programs), loads, wash recipe (the one for the batch’s items suggested first), products (the recipe’s amounts × loads, changeable), then check. The batch moves to Wash queue.',
      },
      {
        area: 'Batches',
        text: 'A batch’s History section shows its queue while it’s waiting: machine, cycle, recipe, loads, products, and when and by whom it was queued. Start wash opens the wash form already filled in from the queue (machine, cycle, recipe and products), and Take out of queue sends it back to Counted.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Dashboard has two new buttons after Inspection: Washing and Drying (Drying is coming soon). Washing is also in the menu, and like the other work pages it opens only while you’re working. Washing’s first page has Counted, the counted batches grouped by work order (look only for now: sending them into the wash queues comes next), and Machines, coming soon, for each washing machine and its queue.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → a To vendor batch: Send to vendor opens a step-by-step wizard, based on the admin’s Outsourcing form: vendor (the usual one for the services first), services, going out (vendor collects or we deliver), when (now or a later day), coming back with the expected back day (from the vendor’s turnaround), then a check with their reference. Now sends it straight away (At vendor). Later saves it for that day, and the batch then has a Confirm collected (or Confirm delivered) button for when it goes.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: a To vendor batch no longer has Add item, Add a set or Split items off, because its items come from its main batch. Once a batch is At vendor its items are locked (no quantity, change or remove), and the page says which vendor has it and when it’s expected back.',
      },
      {
        area: 'Services',
        text: 'An outsourced service’s Done by now has a Turnaround (days): how long its vendor usually takes for this service. It shows on the service page, and on the vendor’s page next to each of its services (the vendor’s usual turnaround when a service has none).',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Send to vendor: Suppliers are no longer listed as vendors. The services step only shows what the chosen vendor does (services it’s the default vendor for, or has a price for). The expected back day now comes from the chosen services’ turnaround with that vendor (the longest, if more than one), or the vendor’s usual turnaround, counted from the day it goes.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Send to vendor has a new step before the check: Labels. It shows the batch’s vendor label, ready to print. It’s optional and can be skipped; a labels section is coming to the laundry app later.',
      },
      {
        area: 'Labels',
        text: 'Vendor label designs have new line options in the editor: Batch number (e.g. B7 or B7.1), Work order and batch together (e.g. WO-0165-B7.1), Item count (how many items are in the batch, e.g. 2 items), and Package count (e.g. 1/2), which numbers the labels printed. In the laundry app’s Send to vendor, the Labels step has How many labels?: with the package count on the design, 3 labels print as 1/3, 2/3 and 3/3. Elsewhere a vendor label prints as 1/1.',
      },
      {
        area: 'Batches',
        text: 'A batch’s Outsourcing → Send to vendor form now works like the laundry app’s. Suppliers aren’t in the vendor list, and What they do only shows the services the chosen vendor does, with the batch’s own ticked. Expected back comes from those services’ turnaround (or the vendor’s usual), counted from a new Going out on day: when the vendor collects it or we deliver it. While it’s still To send, the record shows that day, e.g. “Vendor collects Thu 10 Dec 2026”.',
      },
      {
        area: 'Outsourcing',
        text: 'An outsourcing record now keeps the day it’s planned to go out (collected or delivered). It’s set by the laundry app’s Send to vendor; older records don’t have one.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection has two new buttons on its first page. Counted lists every counted batch, grouped by work order, soonest due first. Outsourcing lists the batches waiting to be sent to a vendor (To vendor), each with its work order. Both buttons show how many there are, and a batch opens its item count, to check the count or split items off.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → counting a batch’s items: tap the number on an item’s card to change just how many there are, in a small popup with − and +. Before, changing the quantity meant going through every step of Change. The pencil still changes everything else.',
      },
      {
        area: 'Batches',
        text: 'Two new batch statuses. To vendor: waiting to be sent to a vendor. Items split off for Outsourcing now go straight to To vendor (before, the sub-batch just stayed Counted), and sending them moves them on to At vendor as before. Split: a batch whose items have all been split off into sub-batches. It’s set automatically, is no longer counted as work in progress, and goes back to Counted if items come back or are added.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: a split now shows on both batches. The main batch’s card counts all its items, including the ones split off, and says where they went, e.g. “1 item · 1 split to B7.1”. The sub-batch’s card says why and where from, e.g. “Outsourcing · from B7”. On the main batch’s count page the split items are still listed, faded and read only, with the sub-batch they’re in; tap one to open that sub-batch.',
      },
      {
        area: 'Apps',
        text: 'Laundry app: the quantity boxes no longer show the small grey up/down arrows beside the number. The − and + buttons do that job.',
      },
    ],
  },
  {
    date: '2026-12-06',
    items: [
      {
        area: 'Apps',
        text: 'Laundry app → Work Orders: a Scheduled order has no batches yet, so choosing it now opens Booking In at step 2, ready to book it in. An order’s batches page has Add batches, which opens Inspection at step 3, where the new batch is added (no separate wizard). Orders already handed over have no button.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Continue an order: Add a batch is now above the batches to sort, so it’s easy to find, and a new Done button at the bottom closes the order and goes back to the list of orders to continue.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Work Orders (from the menu) now has a New work order button. It opens Booking In’s New Order page, where you choose the client and job, so there’s no second wizard to learn.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Batches: a batch at Sorting now opens Inspection’s item count for it, from an order’s batches or from the Batches list. Batches at other steps don’t open anything yet; they’ll open their own sections later.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Clients, Client Jobs, Work Orders and Batches can be looked through at any time, but opening a work order or a batch, or any add button (Add client, Add a job, New work order, Add batches), now needs the staff member to be working. Otherwise the same popup as the menu’s Work links appears, with Open Timeclock, so the records pages are no longer a way round the Timeclock.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Clients → Add client now starts with the same choice as Booking In: New client (the full wizard) or New walk-in (just a name and phone). A walk-in is added with a General job and opens that job’s work orders, ready for New work order.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Clients: only Active clients and Prospects are listed. Add client opens the same New Client wizard as Booking In, but the Client Job step can be skipped: without a job the client is saved as a Prospect. Once saved, choose what’s next: New work order for their job (or Add a Client Job for a Prospect), or open the client. A client’s page has Add a job (the first job makes a Prospect Active), and a job’s page has New work order, which opens Booking In’s New or clone step.',
      },
      {
        area: 'Apps',
        text: 'Laundry app: Clients, Client Jobs, Work Orders and Batches now have their own pages in the app’s style instead of opening the main app’s lists. Start at Clients and go one step at a time: choose a client to see their jobs, a job to see its work orders, and a work order to see its batches. Back goes one step up. From the menu, Client Jobs, Work Orders and Batches list the active ones for every client. Each list has a search box and is grouped by status. The Dashboard’s Treatment, Ironing, Packing and Outsourcing buttons open the app’s batch list for that step. Batches can’t be opened yet: later each will open in the right section for its status.',
      },
      {
        area: 'Apps',
        text: 'New: Laundry app → Messages (a button after Timeclock on the Dashboard, and in the menu under Dashboard). Staff see their conversations with the unread ones first, open one to read and reply, and start a topic everyone can join or a private message to other staff. In the test app you are the staff member you picked, so you see what they would see. These messages are separate from the main Messages page, which hasn’t changed. The Dashboard button and the welcome line show when there are new messages.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Dashboard: the line under “Good morning, Jimmy” now changes. Before you clock in, on a break or after you stop, it tells you what to do on the Timeclock. While you’re working it slowly rotates through what needs attention: overdue work orders, orders due today, drop-offs and collections expected today, orders waiting for Inspection, batches waiting for treatment, ironing or packing, outsourcing due back, machines out of service and unread messages. Tap a message to open its page. In between there are friendly messages and tips, and a nudge to take a break after 4 hours, or to rest on a long day.',
      },
      {
        area: 'Timeclock',
        text: 'A day can now have more than one shift. After Stop, the button is Start again (it was Carry on), and it begins a new shift, so the time between shifts is no longer counted as hours worked (before, Carry on lost the Stop time). Days already saved became one shift each.',
      },
      {
        area: 'Hours',
        text: 'Each day shows its shifts one under the other, with their breaks, and the day’s total adds them up. Editing a day by hand works shift by shift: each has its Start, End and breaks, and Add a shift adds another (for example someone who came back in the evening). Only the last shift can be left without an end.',
      },
      {
        area: 'Apps',
        text: 'New: Laundry app → Timeclock (in the menu under Dashboard). Staff clock in and out and see their own hours on one page: Start, Break, Back to work and Stop at the top, and the month of hours below, with a total for each week and the month. There’s no one to pick, because the app already knows who you are. Back returns to the Dashboard. Staff → Timeclock and Staff → Hours are unchanged.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Dashboard: a Timeclock button under the welcome message shows how your day is going: Not started, Working, On a break or Finished, with your times and hours worked today (for example “Since 08:02 · 3h 10m worked”). It updates by itself. Tap it to clock in or out.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Dashboard: the work buttons (Booking In, Inspection, Treatment, Machines, Ironing, Packing, Outsourcing) only open while you’re working. Before you Start, on a break or after you Stop, they’re greyed out, with a line above them saying what to tap on the Timeclock. Clients, Client Jobs, Work Orders and Batches always open.',
      },
      {
        area: 'Apps',
        text: 'Laundry app menu: the Work links (Booking In, Inspection) in the side menu, the phone’s bottom bar and More also need you to be working. If you’re not, a popup says why, with Open Timeclock to start, or carry on, your day.',
      },
    ],
  },
  {
    date: '2026-12-05',
    items: [
      {
        area: 'Batches',
        text: 'Adding an item line on a batch is quicker: choosing the item fills in its first size instead of Not set, and Quantity starts at 1. Both can still be changed.',
      },
      {
        area: 'Apps',
        text: 'Laundry app menu: Dashboard at the top, then Work (Booking In, Inspection) and Admin (Clients, Client Jobs, Work Orders, Batches). On phones the bottom bar is Bubbles LIMS, Dashboard, Booking In, Inspection and More; More lists everything in the same groups. Machines, Treatment and the rest join the menu once they’re worked on.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: counting a batch now has an Add a set button (also after adding an item). Choose the kind of set, the set and how many, check the list of items it adds, then Add. Every item comes in with its size, amount and usual services, and can be changed or removed afterwards like any other line.',
      },
      {
        area: 'Batches',
        text: 'The + on a batch’s Items section now offers Add item or Add set. Add set: choose a saved item set and how many (e.g. 2 × Superking Linen Set), and all its items are added in one go with their sizes and amounts, each with the item’s usual services. They’re grouped under the set’s name, which you can change before adding (e.g. to the room). Each line can then be edited as usual.',
      },
      {
        area: 'Setup',
        text: 'New Setup → Item Sets section: groups of items that usually come in together, e.g. Superking Linen Set = Super King Duvet × 1, Super King Fitted Sheet × 1, Super King Flat Sheet × 1, Large Pillow Cover × 4. Give the set a name and category, then add its items with their size and how many. Sets will later be added to a batch in one go, to make counting quicker. Choosing an item fills in its first size, and the Copy button at the top of a set makes a new set with the same items (e.g. King Linen Set from the Superking one, then change the sizes).',
      },
      {
        area: 'Items',
        text: 'More item categories: Delicates, Accessories, Uniforms, Sport, Workwear, Wetwear, Soft Furnishings, Home Upholstery, Boat Upholstery, Carpets and Other. They show everywhere categories are chosen (items, wash recipes, standing instructions).',
      },
      {
        area: 'Items',
        text: 'Items have a new optional Reference: the laundry’s own short code for the item, handy when two items share a name but have different prices. Add or change it under Details (pencil) on the item’s page; it shows in Details and the Items search finds it. Two new sizes: XS and XXXL.',
      },
    ],
  },
  {
    date: '2026-12-04',
    items: [
      {
        area: 'Apps',
        text: 'Laundry app dashboard: Deliveries is now Logistics (still coming soon) and sits after Packing. New buttons: Treatment (before Machines) lists the batches in stain treatment, and Outsourcing (after Logistics) lists the batches out with vendors.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In: after Mark as received there’s a new last step to print the intake bag labels, one per bag (“Villa Sol 1/3”). Print all of them or tap to pick some, then Done goes back to the list. New Order does the same after Create Work Order when the client drops the order off there and then (the labels need the new WO number). The step is skipped when only items were counted.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In: each scheduled work order now shows the day it’s due to arrive: “Pickup Tue 9 Dec” when we’re collecting it, or “Drop-off Tue 9 Dec” when the client has arranged to bring it in. The list is sorted by that day, soonest first. New Order asks for the pickup or drop-off day when you choose Arrange pickup or Scheduled drop-off, and the usual due date counts from that day.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: after Confirm counted you can split items off the batch into a sub-batch (B1.1, B1.2…), and any counted batch has a Split items off button. Choose why (Stain treatment, Outsourcing, Hang drying or Other), how many of each item to move, check and tap Split off. Stained items go into a sub-batch at Treatment, which is how they’re sent for stain treatment.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Continue an order now shows every Processing order in two groups: Still being sorted (with how many batches are left) and Sorted, still processing. So an order’s counts can still be checked or corrected after all its batches are counted.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: the expected against counted list is now on the order’s batches page, above Batches to sort. The count items page shows just the client, job and work order number at the top, leaving more room for the items.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: an order’s page has a Show sorted batches button. Tap a batch that’s already been counted to correct its items, e.g. a sock found inside a duvet cover after washing.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: tap a batch to count its items. Add each item in quick steps: the kind of item (Bed Linen, Towels…), the item, its size, how many, then its services (the usual ones are ticked; tap to change). Each item is saved straight away, so you can stop and come back later. When the batch is fully counted, tap Confirm counted to move it on to Counted. For orders with expected items (a clone or a quote) it shows how many of each have been counted so far. After creating batches for a new order, it now goes straight to its batches to start counting.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: the work order tiles show when each one is due: Due in 3 days, Due tomorrow, Due today, or Overdue once the date has passed.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection → Continue an order lists the Processing work orders that still have batches being sorted, with how many are left. An order drops off the list by itself once all its batches have moved on. Choose one to see its batches still to sort, and add another batch with the same quick steps (name, colour, bags). Inspecting the items in a batch is coming next.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Inspection: Start a new order lists the received work orders. Choose one to see the job’s details and standing instructions, then add its batches one at a time in three quick steps: name (tap a suggestion like Master Bedroom or type one), colour, and which bags it came from. Then choose Add another batch or Continue to see the list, where each batch can be changed or removed. A job that keeps bags separate can make one batch per bag in one tap. Check the batches and tap Create. The batches start at Sorting and the work order becomes Processing. Continue an order and adding items are coming next.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → New Order → Clone a work order: choose one of the job’s finished work orders (Ready, Out for delivery, Collected or Delivered), then go through the same steps as a new order. When it’s created, the earlier order’s batches are copied with last time’s counts to confirm, like copying a previous order in the admin form. If the due date is too close for last time’s hang-dry or outsourced items, it warns. Clone is greyed out for a job with no finished work orders yet.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → New Order: after choosing a client, New Job adds a Client Job for them (name and type, as in the New Client steps) and goes straight on to New work order for it.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → New Client → New walk-in: type a name (and a phone if they have one) and tap Add walk-in. This adds the client with a General job, like the walk-in option in the admin New Work Order form, and goes straight to the order’s due date step with Drop-off now already chosen.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In → New Order → New Client: choose New client (New walk-in is coming later) to add a client step by step, with the same steps as Clients → New client (wizard) but in big touch buttons. The Client Job is needed here, because the work order is booked against it. After Save client it goes straight on to New work order for that job.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In → New Order creates a work order step by step: choose the client, then the job, then New work order (Clone is coming later). Then choose how it arrives: Drop-off now, Scheduled drop-off (new: the client will bring it) or Arrange pickup. Set the due date and choose Client collects or We deliver. For a drop-off now, count the bags and/or items. Last, check it and tap Create Work Order. A drop-off now is created already Received; the others are Scheduled, ready to book in when they arrive. New Client and New Job are coming later.',
      },
      {
        area: 'Apps',
        text: 'Laundry app → Booking In is the first real step-by-step flow. It lists the Scheduled work orders (oldest first, with a search). Tap one to see the client and job, count the bags and/or items that arrived (big + and − buttons, at least one needed) and tap Confirm Booking. Then check or change the due date (quick buttons like Tomorrow, or pick a date) and tap Mark as received. The order becomes Received and saves who booked it in (shown on the work order as "Received … by Maria"). It then goes back to the list for the next one. New Order is coming later.',
      },
      {
        area: 'Lists',
        text: 'The Tiles view now shows 2 tiles across on phones instead of 3, so they’re easier to read. Work order tiles show the client’s name in small teal text above the work order name.',
      },
      {
        area: 'Apps',
        text: 'In the Laundry app, the Machines page (choose Washers or Dryers) has a Back button to the dashboard. The app’s sections will work step by step, so each step will get a Back button as we build them.',
      },
      {
        area: 'Apps',
        text: 'The Laundry app dashboard has more buttons, in two groups. First the day’s work: Deliveries, Booking In, Inspection, Machines, Ironing and Packing, marked "Soon" for now while we plan what they’ll do. Then, below a line: Clients, Client Jobs, Work Orders and Batches (Clients and Client Jobs are new in the app’s menu too). The buttons in both apps no longer have an arrow on the right, which gives the text more room.',
      },
      {
        area: 'Apps',
        text: 'Laundry app buttons now open the lists we already have, as a first step: Booking In shows new (Scheduled) work orders, Inspection the batches being sorted, Ironing the batches being ironed and Packing the batches being packed. Machines asks Washers or Dryers, then shows those machines. Deliveries is still "Soon".',
      },
      {
        area: 'Apps',
        text: 'The Client app dashboard shows ideas for what clients could do in their app, as "Soon" buttons to talk through: Book a Pickup, Where’s My Laundry?, Deliveries, Regular Collections, Report a Problem, Client Jobs, Linen With Us, Reports, Prices, Invoices & Payments, Quotes, Messages, Team and Notifications.',
      },
    ],
  },
  {
    date: '2026-12-03',
    items: [
      {
        area: 'Apps',
        text: 'First sketch of the Client app and the Laundry app (demos, to build up a little at a time; they’ll be made for phones and tablets). Apps → Client App: choose a client to see their dashboard, with Client Jobs coming soon. Apps → Laundry App: choose a staff member to see their dashboard, with Work Orders and Batches. Inside an app the menu shows that app’s links; Bubbles LIMS at the top goes back.',
      },
      {
        area: 'Work Orders',
        text: 'The Work Orders list now shows only active work orders (not yet handed back) to start with, like Batches. Choose "All" or another status in the filter to see the rest.',
      },
      {
        area: 'Menu',
        text: 'Messages has moved to the bottom of the side menu, between your name (My Profile) and Sign Out. On phones, the More menu now shows every link (the bottom bar’s too) in the same groups as the side menu (Work, Customers, Billing, Setup, Admin, Staff…), with smaller tiles, and Messages, My Profile and Sign Out in a row at the bottom.',
      },
      {
        area: 'Users',
        text: 'The Developer role now has the same access as Owner, and the same protection: only an owner or developer can add, change, set the password of or delete an owner or developer. Developers can also edit or delete anyone’s notes. The Developer badge is now black with red text.',
      },
      {
        area: 'Staff',
        text: 'A staff member’s page shows their user role next to their name.',
      },
      {
        area: 'Staff',
        text: 'New: a Staff group in the menu, with Staff, Timeclock and Hours. Staff lists the people who work at the laundry. Owners and managers add a staff member by picking their user, then the start date, finish date (when someone leaves), contracted hours a week and Active or Left. Name, phone and email come from the user, so they’re only kept in one place. Not every user is staff (developers, and clients later).',
      },
      {
        area: 'Staff',
        text: 'Private details on a staff member (hourly rate, DNI / NIE, social security number, notes) can only be seen by owners, managers and the staff member themselves.',
      },
      {
        area: 'Timeclock',
        text: 'New: Staff → Timeclock, to record the hours staff work. Every active staff member is listed (you first) with Start, Break, Back to work and Stop. Use it on your own phone, or leave the laundry computer signed in and each person taps the buttons by their own name. Doing it for someone else asks first, so a wrong name isn’t tapped by mistake.',
      },
      {
        area: 'Hours',
        text: 'New: Staff → Hours shows the hours worked a month at a time, with a total for each week and the month (and the contracted hours, when set). Owners and managers see everyone’s totals and can open each person; everyone else sees their own.',
      },
      {
        area: 'Hours',
        text: 'Times can be corrected by hand with the pencil on a day (start, end, breaks, a note), and a forgotten day can be added with the calendar button. Staff can fix their own days; owners and managers anyone’s. Every change is kept on the day: who changed what, and when.',
      },
    ],
  },
  {
    date: '2026-12-02',
    items: [
      {
        area: 'Messages',
        text: 'New: Messages, at the top of the menu, for talking about the app inside the app. Start a topic (an idea or subject everyone can join) or a private conversation with one or more people, from the + button. New messages show up straight away, and a number next to Messages shows how many conversations have something new (a dot on the phone’s More button).',
      },
      {
        area: 'Messages',
        text: 'Topics can have a status: Idea, Planned, In progress or Done. Change it from the flag button in the conversation. "Show as: Board" lists the topics in a column for each status, so we can see what’s planned and what’s done.',
      },
      {
        area: 'Messages',
        text: 'Link to records: the link button next to the message box picks a work order, batch, client, Client Job, quote, invoice and more. Pasted app addresses become links too. Tap a link to open the record.',
      },
      {
        area: 'Messages',
        text: 'You can delete your own messages (on a phone, tap your message first). The ⋯ button in a conversation renames it; whoever started it can also delete it there.',
      },
      {
        area: 'Labels',
        text: 'Fixed: labels printed several at once came out small, in the top-left corner. They fill the label again.',
      },
      {
        area: 'Labels',
        text: 'Package label designs can be set for Client Job types, e.g. a cabins design for Motor Yachts. Open the design and tap the job types under "Use for job types". Each job type has one design; the Labels list shows which.',
      },
      {
        area: 'Batches',
        text: 'Packing: a batch prints with its Client Job type’s package design, unless another is picked on the batch. The dropdown marks the job type’s design.',
      },
      {
        area: 'Work Orders',
        text: 'Labels: a batch marked Ready shows a red note, and its package labels are greyed out and can’t be printed from the work order, so they aren’t printed twice by mistake. To reprint them, open the batch.',
      },
      {
        area: 'Work Orders',
        text: 'Labels: the package labels are shown batch by batch, each under its batch’s line. Print all and Print selected still cover every batch.',
      },
      {
        area: 'Labels',
        text: 'Print panels no longer repeat the count, e.g. "King × 2" instead of "King × 2 · 2 labels".',
      },
      {
        area: 'Labels',
        text: 'Stained label designs can also be set for Client Job types, like package designs.',
      },
      {
        area: 'Batches',
        text: 'Packing: a new "Stained label" dropdown chooses the design for the batch’s stain packages. It shows when there’s more than one stained design.',
      },
    ],
  },
  {
    date: '2026-12-01',
    items: [
      {
        area: 'Labels',
        text: 'New "Package count" line for package and stained label designs, e.g. "3/7". Packages are numbered across their whole batch, so a missing package is easy to spot. Each numbered label can be reprinted on its own and keeps its number.',
      },
      {
        area: 'Labels',
        text: 'The "Stain can’t be removed" label is now called "Stained label".',
      },
      {
        area: 'Labels',
        text: 'Each label design has a description box for notes, e.g. which jobs use that design. The description shows on the Labels list.',
      },
    ],
  },
  {
    date: '2026-11-30',
    items: [
      {
        area: 'Labels',
        text: 'Labels now print on the Brother label printer, from the app and from the original P-touch software.',
      },
      {
        area: 'Work Orders',
        text: 'Labels: each group (intake bags, to vendors, packages) has a Labels button. Print all the labels at once, or tap the ones you need and print just those. Copies are included, e.g. "Superking Set × 3" prints 3 labels.',
      },
      {
        area: 'Batches',
        text: 'Packing: the package labels print from here too, all or the ones selected.',
      },
      {
        area: 'Batches',
        text: 'Packing: each batch can choose which package label design it prints with. Batches left on the Default follow the Default design.',
      },
      {
        area: 'Outsourcing',
        text: 'The vendor label prints the same way as the other labels.',
      },
    ],
  },
  {
    date: '2026-11-28',
    items: [
      {
        area: 'Client Jobs',
        text: 'Filters now stay on when the filter panel is closed. The applied filters are shown under the page title, e.g. "First Impressions · Residential · Active".',
      },
      {
        area: 'Client Jobs',
        text: 'Tap the filter line under the title to change the filters, or the × next to it to clear them. A dot on the search button shows when the list is filtered.',
      },
      {
        area: 'Client Jobs',
        text: 'The filter panel is smaller. On a computer, all the filters fit on one row, with a button at the end to clear them.',
      },
      {
        area: 'Client Jobs',
        text: "A client's Client Jobs button now opens the list already filtered to that client, without opening the filter panel.",
      },
      {
        area: 'Client Jobs',
        text: 'Filters are kept in the page address, so Back, refresh and shared links keep the filtered list.',
      },
      {
        area: 'Client Jobs',
        text: 'The filter line sits closer to the page title. On a phone, the clear button is a full-width "Clear filters" button at the bottom of the filter panel.',
      },
      {
        area: 'Users, Contacts, Clients',
        text: 'The same filters as Client Jobs: they stay on when the panel is closed, show under the page title, and use the smaller filter panel.',
      },
      {
        area: 'Clients',
        text: 'The + button now opens a small menu: "New client" or "Walk-in". The separate walk-in button has gone, leaving more room for the page title.',
      },
      {
        area: 'Clients',
        text: "On a client's card, the Client Jobs button shows how many jobs the client has.",
      },
      {
        area: 'Cards',
        text: 'The button that opens the full page (Clients, Users, Contacts, Client Jobs) now has a brighter colour, so it stands out from the other buttons.',
      },
      {
        area: 'Client Jobs',
        text: 'Each client job card has a Work Orders button showing its active orders, e.g. "2 orders". It opens Work Orders showing just that job\'s active orders.',
      },
      {
        area: 'Client Jobs',
        text: 'The table view has two new columns: Active orders and Total orders for each job.',
      },
      {
        area: 'Tables',
        text: 'On a computer, the filter panel of the Clients, Client Jobs, Contacts and Users tables has a row of tick boxes to choose which columns are shown. Each computer remembers its own choice.',
      },
      {
        area: 'Work Orders',
        text: 'Work orders can now be shown as cards, tiles or a table. Cards and the table show how many batches each order has; tap the number to see those batches.',
      },
      {
        area: 'Batches',
        text: 'Batches can now be shown as cards, tiles or a table, and use the new filters, including a Work order filter. The list still opens on active batches; "All" shows every one.',
      },
      {
        area: 'Clients',
        text: 'New "Client wizard" on the + button: add a client step by step, made for phones. Type, name, contact, address, billing and their first Client Job; only the type and name are needed. Everything is checked on one screen before saving.',
      },
      {
        area: 'Clients',
        text: 'The Client wizard can also add a contact person (name, phone, email) and their role at the client. At the end it offers "New work order" when a Client Job was added, or "Add a Client Job" when not.',
      },
      {
        area: 'Users',
        text: 'New "User wizard" on the + button: add a user step by step on a phone. Name, email and phone (with WhatsApp), role and password. New users start as Active.',
      },
      {
        area: 'Client Jobs',
        text: 'The Client Jobs page can open straight onto the add form with the client already chosen (used by the Client wizard).',
      },
      {
        area: 'Clients',
        text: 'New clients start as Prospect and become Active once they have a Client Job. The Status choice has gone from the New client form (it is still on the edit form). Walk-ins are Active straight away, as they get a General job.',
      },
      {
        area: 'Machines',
        text: 'Machines can now be shown as cards, tiles or a table, and filtered by type and status (free, running, out of service). A running machine\'s card shows what it is doing and the time left, with a Finish button.',
      },
      {
        area: 'Setup',
        text: 'Services, Items, Equipment, Products, Wash recipes, Delivery zones and Vendors now have cards, tiles and a table, with the same filters as the other lists.',
      },
      {
        area: 'Menu',
        text: 'The Apps links are now called "Laundry App" and "Client App".',
      },
      {
        area: 'Quotes, Invoices',
        text: 'Both lists now have cards, tiles and a table, with the same filters as the other lists. Quotes can also be filtered by client.',
      },
      {
        area: 'Payments',
        text: 'Each payment has its own page, showing the invoices it paid with a link to each. The payments list now has cards, tiles and a table, and can be filtered by method, type and client.',
      },
      {
        area: 'Payments',
        text: 'The "Owed to you" box has an "Unpaid invoices" button that opens the invoices still to be paid. The client credit amount opens the invoices with credit to move or refund.',
      },
      {
        area: 'Contacts',
        text: 'In the table, the "Linked to" column is now called "Parent".',
      },
      {
        area: 'Tables',
        text: 'Counts in the Clients and Client Jobs tables can be clicked: a client\'s Jobs or Active orders, and a job\'s Active or Total orders, open that list already filtered.',
      },
      {
        area: 'Client Jobs',
        text: 'In the table, the client name link is highlighted on hover instead of underlined, the same as the clickable counts.',
      },
      {
        area: 'Clients',
        text: 'The Client Jobs button on a client card now reads e.g. "3 jobs" or "No jobs".',
      },
      {
        area: 'Work Orders',
        text: 'New "Client job" filter, plus the same filter style as the other lists: filters stay on, show under the title, and fit on one row on a computer.',
      },
      {
        area: 'Tables',
        text: 'The round initials before names in the Users, Clients and Contacts tables are smaller, so the rows are shorter.',
      },
      {
        area: 'Menu',
        text: 'Trips is now shown as Logistics. The Logistics app link has been removed from Apps.',
      },
      {
        area: 'Dev',
        text: 'New Updates page (this page): a day-by-day log of changes to the app.',
      },
    ],
  },
];
