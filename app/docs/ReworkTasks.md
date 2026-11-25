# Bubbles LIMS – Rework Tasks

Work one section at a time. Finish and test a section before starting the next.
Old sections keep working on the old theme until they are rebuilt.

---

## Phase 0 – Prep
- [x] Create a `rework` branch from `dev`
- [x] Delete the `services` branch (already fully merged into `dev`)
- [x] Fix ESLint (ignore `.firebase/` build output) and the one lint error in `Background.tsx`
- [x] Remove the auth token `console.log` in `AuthProvider.tsx`
- [x] Check Firestore security rules in the Firebase console and compare with the draft `firestore.rules`
  - Live rules allow any signed-in account to read/write everything, including `users` (so a user could change their own role)
  - Deploy the stricter draft together with the Phase 4 user-creation fix
- [x] Check whether public sign-up is enabled in Firebase Authentication (anyone could create an account)
  - Sign-up and self-delete turned off in Authentication → Settings → User actions
  - Adding users from the app won't work until the Phase 4 fix
- [x] Delete unused `views/Template.tsx`
- Keep `views/orders/` for possible later use (not routed)
- Keep `views/template/` until the new templates exist

## Phase 1 – Colour theme
- [x] Move colours into `tailwind.config.js` as named colours: `brand`, `accent`, `muted`, `success`, `warning`, `danger`
- [x] Use them like normal Tailwind classes: `bg-brand-900/80`, `text-accent-400`, `border-accent-500`
- [x] Rename existing blue/cyan/gray/red classes across the app to the new names (no visual change)
- [x] Label colours (job statuses, user roles) moved into the shared `Badge` tones
- [x] Layout styling lives inside the shared components, not in a theme file
- [x] Remove the old theme files

## Phase 2 – App shell
- [x] Rebuild `AppShell` layout (sidebar on desktop, bottom nav on mobile)
  - Shell owns the screen height (`h-dvh`); pages fill it and scroll inside
- [x] Sidebar and MobileNavigation share one nav list and one sign-out function
- [x] Give each nav item its own icon (several are using the same one)
- [x] Sidebar: grouped sections, logo at top, signed-in email above Sign Out
- [x] Mobile: 4 pinned tabs (Dashboard, Jobs, Clients, Invoices) + More sheet
- [x] Fix Dashboard always showing as active in the nav
- [x] Shared `PageHeader` component: icon, title, action buttons on the right
- [x] Fixed header height (56px), content fills the rest
- [x] `IconButton` for header actions (with tooltip/label)
- [x] Check the shell on phone and desktop in the browser
- [x] Loading and error states (replace `alert()` / `confirm()` with in-app messages and a confirm dialog)
  - `toast.success/error/info()` messages (`stores/toastStore.ts`, `ui/Toaster.tsx`)
  - `await confirmDialog({...})` for deletes and risky actions (`stores/confirmStore.ts`, `ui/ConfirmDialog.tsx`)
  - `Spinner`, `LoadingState`, `ErrorState`, `EmptyState` (`ui/States.tsx`), used from Phase 3 on
  - All 18 form `alert()`s now use `toast.error()`

## Phase 3 – Shared building blocks
- [x] `Page` – header + scrollable content area (built early; used by Dashboard, Batches, Invoices, Quotes)
- [x] `Card` – header (avatar, title, subtitle, badge), tap to expand, `CardSection`, `DetailRow`, `CardActions`/`CardAction`, plus `Panel` (`ui/Card.tsx`)
- [x] `Badge` and `Avatar` (`ui/Badge.tsx`)
- [x] `DataList` – loading, error + retry, empty, "no matches", renders items (`ui/DataList.tsx`); `matchesSearch()` helper (`lib/search.ts`)
- [x] Form parts – `Field`, `Input`, `Select`, `Textarea`, `FieldRow`, `FormActions` (`ui/Form.tsx`) and `Button` (`ui/Button.tsx`)
- [x] Shared Firestore helpers: `createCrudService()` with friendly error messages (`services/firebase/crud.ts`)
- [x] Firestore set to ignore `undefined` fields when saving
- [x] React Query set up (`lib/queryClient.ts`); `createCrudHooks()` gives each section `useList/useOne/useCreate/useUpdate/useRemove` (`hooks/createCrudHooks.ts`)
- [x] Failed saves/deletes show an error message automatically; loaded data is cleared on sign-out
- [x] Try the pieces out for real in the Users section (Phase 4) and adjust
- [x] Starter for new sections: `views/simple` (basic) or copy the closest full section; old `views/template` removed

## Phase 4 – Users (first section on the new setup)
- [x] Rename "Staff" to "Users" consistently (route, folder, nav); `/staff` redirects to `/users`
- [x] List and cards using the shared components, with search and role filter
- [x] Add/edit user form with errors shown under each field
- [x] Cloud Functions `createUser`, `updateUser`, `deleteUser` (`functions/src/index.ts`, region europe-west1)
  - Check the caller's permissions; only owners can add, change or delete owners; nobody can change their own role or delete themselves
- [x] Role saved on each login token as a custom claim (`role`) when a user is added or their role changes
- [x] Show/hide Add, Edit and Delete buttons by the signed-in person's permissions
- [x] Delete asks for confirmation first
- [x] User page (`/users/:id`) with Edit, Delete and Back in the header; list cards link to it
- [x] My Profile (`/profile`) from the sidebar email and the mobile More menu
- [x] Everyone can edit their own name and phone; email and role need user-edit permission (checked in `updateUser`)
- [x] Email can't be changed after a user is created (form, app and `updateUser` all refuse it)
- [x] Hide the users list while the "New user" form is open
- [x] List views (James, 2026-11-21), tried on Users first: header switch between Cards, Tiles (3 across on a phone,
      6 on desktop) and Table (desktop only; sortable Name / Email / Role, row opens the user). The choice is saved
      per list on this device; a saved Table shows as Cards on a phone. Shared: `DataList layout="tiles"`, `Tile`,
      `DataTable` + `TableAction`, `ViewSwitcher`, `useListView('users')`, `Avatar size="sm"`
- [x] Sidebar shows the user's name instead of their email (email in the tooltip). The login's `displayName` is kept
      the same as the user record's name (`useLoginNameSync`): fixes older logins without one and refreshes after a rename
- [x] Checked on phone and desktop (James, 2026-11-21): looks good; other lists get the views as their sections are
      tweaked
- [x] Change password on My Profile (Password section, own page only): current password, new one twice, show/hide.
      Done in the app with Firebase Auth (re-sign-in with the current password, then update), so no Cloud Function.
      Plain-word errors (wrong current password, too short, too many tries). Checks with Claude User: 8/8 pass
      (password changed and put back)
- [x] Set another user's password (James, 2026-11-21, until Forgot password exists; email + password sign-in only for
      now, Google sign-in maybe later): Password section on their page for people who can edit users (owner, manager,
      developer); only an owner for an owner; never your own (use My Profile). Cloud Function `setUserPassword` checks
      the same, then signs them out on every device
- [x] `setUserPassword` deployed (2026-11-21); checks with the test accounts and a throwaway user: 15/15 pass
      (signed out, owner's password by a manager, own password, too short, missing user all refused; manager and
      owner can set an operator's; the person's other sign-ins are ended; throwaway user deleted afterwards)
- [ ] Activity log (James, 2026-11-22: actions only, no page views; with `updatedBy` as groundwork for auditing;
      kept 12 months; who can see whose activity waits for roles and permissions)
  - [x] One document per person per day (`activity/{uid}_{day}`, events in a list); events wait in the app and are
        saved together every 15 s, when the app is hidden or closed, and before signing out (`activity_service.ts`)
  - [x] Logged: add / change (names of the fields that really changed, never values) / delete through
        `createCrudService` automatically; status moves as "Moved … to Ready"; sign in / out; users, passwords;
        work orders, batches (lines, sub-batches, copy, return), invoices (issued, corrected), payments, refunds,
        trips (done, edited), quotes, walk-ins / enquiries, notes, label designs, invoicing settings
  - [x] `updatedBy` on every record (shared service and `updatedFields()` in every direct write); Record section
        shows "Last changed by". The login's name is used, so no extra read per save
  - [x] User page: Activity section (last 7 days, "Show the 7 days before"); Settings → Users: everyone's activity
        by day (day picker)
  - [x] Settings → Users: User filter (All users by default; everyone with a user record, plus anyone deleted who
        shows in that day's activity). Long lists show 60 events, then "Show 60 more" (already loaded, so no extra
        reads); the user page's Activity section too (James, 2026-11-22)
  - [x] `firestore.rules` deployed 2026-11-22 (`activity`: own days only, add-only, never deleted; invoices allow
        `updatedBy`)
  - [x] TTL policy on `activity.expireAt` switched on 2026-11-22 (gcloud); each day's `expireAt` is set 365 days ahead
  - [x] Checks with the test accounts: activity 19/19 (updatedBy, only changed fields, no-change saves not logged,
        status moves, notes, deletes incl. client / vendor batches, saved in groups, rules: own days only, add-only,
        no delete, signed-out refused); setUserPassword 15/15 still passes
- [x] Users: names, client role, future links (James, 2026-11-22)
  - [x] First and last name (`nameFirst`, `nameLast`; last optional) and "Show name as" Full name / First name only
        (`nameDisplay`). `name` is kept and worked out from them on every save (record and login), so every screen
        keeps using `name`. Form shows a preview; user page shows the full name; search finds first and last names
  - [x] Cloud Functions take the name parts; `name` alone is still accepted from older app versions (becomes the
        first name)
  - [x] New role **Client** (for the future client app): no permissions; the Firestore and Storage rules don't count
        it as staff (it can only read its own user record); the app shows "This app is for staff"
  - [x] `staffId` (future staff records: hours, wages…) and `contactId` (future client app: the contact, and through
        it the client) on users, empty for now (decided 2026-11-22: contactId rather than clientId)
  - [x] User cards: only the button to the user page (call / email / WhatsApp on the user page only); the table's
        contact buttons removed too
  - [x] Functions, `firestore.rules` and `storage.rules` deployed (2026-11-22). Fix found on the way: fields left out
        of an update arrive at the function as null and counted as "clear it" (a missing role was refused, a missing
        phone would have been wiped); the function now ignores null fields and the app only sends what it changes
  - [x] All 8 users converted: `name` → `nameFirst`, last name empty, shown as full name; names, phones, roles and
        emails unchanged (backup in the scratchpad, `names/users-backup.json`)
  - [x] Checks with the test accounts and throwaway users: 23/23 (name parts, shown name and login name follow,
        older app sending `name`, nulls ignored, client login refused everything but its own record and can't add
        users, managers still can't change owners); activity 19/19, passwords 15/15, Storage images 26/26
- [x] Small tweaks (James, 2026-11-23): the list view switch is one header button that opens a Cards / Tiles / Table
      menu (current view's icon; closes on choosing, outside tap or Escape); on the user page Edit moved from the
      header to the Details section (pencil, form opens in the section like other pages)
- [x] Roles section prepared (James, 2026-11-23), ready for the roles and permissions task:
  - [x] Admin → Roles (`/roles`, `/roles/:id`): Added roles and Built-in roles, search, user count per role
  - [x] The six built-in roles stay in code (`functions/role_functions.ts`) so the rules can rely on them: shown with
        a lock, a description and what they can do today; can't be edited or deleted
  - [x] Added roles in `roles`: name (unique, built-in names too), description, colour, based on (Manager, Operator,
        Driver or Developer: where its permissions start and which fixed rules apply). Add, edit, delete (refused while
        users have it). Role page: details, permissions (read only, from the base role for now), its users, record
  - [x] Owners and developers add, edit and delete roles; everyone else sees them read only (`firestore.rules`
        `roles` match deployed 2026-11-23: only known fields, known colour and base)
  - [x] Checks with the test accounts: 15/15 (add, trim, duplicate / built-in / empty names and owner as base
        refused, edit; rules refuse extra fields and bad base; manager can read but not add, edit, delete or write
        directly; test role deleted)
  - [ ] Not yet (roles and permissions task): give users an added role (user form, `createUser` / `updateUser`),
        edit a role's permissions, use them in the screens and rules
- [x] User status and WhatsApp (James, 2026-11-23)
  - [x] `status`: Active or Disabled (missing = active). Doesn't block anything yet (groundwork for stopping access
        without deleting). Shown and changed in the user page's Account section (pencil), above Added; people who
        can edit users, only an owner for an owner, never your own (checked in `updateUser`). Users list: Disabled
        badge (cards, tiles, table column) and a Status filter
  - [x] `whatsapp`: a WhatsApp switch next to the phone on the user form; the user page's WhatsApp button only shows
        when it's on. No phone = off (also when the phone is cleared); everyone can switch their own
  - [x] `createUser` / `updateUser` deployed 2026-11-23; the 4 users with a phone number got WhatsApp on (they all had
        the button before; backup in the scratchpad, `whatsapp/users-backup.json`; other fields unchanged)
  - [x] Checks with the test accounts and throwaway users: 16/16 (WhatsApp on / off / cleared with the phone, status
        by owner and manager, owner and own status refused, bad status refused); names 23/23 still pass
  - [ ] Later (roles and permissions): what Disabled does (e.g. sign-in refused, Firebase Auth login disabled)
- [x] WhatsApp links with the country code (2026-11-23): `wa.me` needs it, so a number saved as "600 123 456" opened
      the wrong chat. Shared `whatsappNumber()` (client_functions): "+" or "00" numbers kept as written, a 9-digit
      Spanish number gets 34, anything else used as written. Users, clients, contacts and vendors all use it. Also
      fixed: the users' own helper (added the same day) stripped the letter D instead of non-digits
- [ ] Later: personal settings on the user page
- [ ] Later (ideas, James 2026-11-23):
  - [ ] Delete user: the confirmation suggests disabling instead (keeps their history), like Inactive on delivery zones
  - [ ] User page: last sign-in (Firebase Auth keeps it; the activity log has sign-ins), to help decide who to disable
  - [ ] Change a login's email (owners only, careful: it's the sign-in), with Forgot password; today it means
        deleting and adding the user again
- Who can see the Users list and other people's pages → moved to Tasks.md, Later (roles and permissions, one task)
- [x] Deploy the functions: `firebase deploy --only functions` (from `app/`)
- [x] Test add, edit and delete in the app
- [x] Automated checks with the Claude test accounts: 33/33 pass (permissions, owner protection, validation, email change, delete, direct-write blocked)
- [x] Fix: managers could change an owner's email (login takeover risk) – now only owners can change owners' details
- [x] Deploy the stricter `firestore.rules` (staff only; nobody writes `users` directly) – live since 2026-11-11
- [ ] Existing users get their role claim the next time their role is changed (only matters once rules use claims)
- [x] Shared components adjusted along the way (Section, RecordSection, CardAction disabled, AddressFields)

## Phase 5 – Clients and Contacts (built together)
Decisions (2026-11-11): fresh start with the data (exported first); a contact belongs to one client;
keep the name "Client Jobs".

**Data**
- [x] Contact: `name, email, phone, address, clientId?, role?` – the link and the role (primary, billing, captain…) live on the contact only
- [x] Client: `name, email, phone, address, clientType, status, clientJobs[]` – drop `clientContacts` and old `contacts`
- [x] Clean `ClientType` list (removed `'Yacht Maintainence'`; kept `'yacht-cleaning'` as a real type)
- [x] Client page finds its contacts with "contacts where clientId = this client" (nothing to keep in sync)
- [x] Deleting a client unlinks its contacts (contacts are kept)
- [x] Services and hooks on `createCrudService` / `createCrudHooks`; keep `getAllClients`/`getClient` working for the Jobs section until it's rebuilt

**Contacts screens**
- [x] List with search and "client" filter; add contact (optionally choose client and role)
- [x] Contact page: details, linked client (link/unlink, role), edit, delete

**Clients screens**
- [x] List with search, status and type filters; add client (name, type, status only)
- [x] Client page with sections, each with its own small edit form:
  - Details (name, type, status) · Contact info (phone, email, address) · Contacts (linked list; add existing or new contact; change role; unlink) · Client Jobs (linked list; add existing or new; unlink)

**Client Jobs (own collection `client-jobs`)**
- [x] Client Job: `name, jobType, status (active/inactive), clientId?, address, notes` – linked to a client the same way as contacts
- [x] Client Jobs section (list with search and client/type/status filters; add; page with edit/delete)
- [x] Client page lists its Client Jobs and can add new ones (no unlink/link existing: a job stays with its client)
- [x] Client is required when creating a client job and can't be changed afterwards
- [x] Deleting a client also deletes its Client Jobs (contacts are only unlinked)
- [x] Old `clientJobs` list removed from clients; the Jobs "new job" form now picks from the client's active Client Jobs
- [x] Added to Settings → Data export

**Record and editing**
- [x] `createdBy` (uid + name) saved automatically on every new record by `createCrudService`; shown in a shared Record section with added/last updated
- [x] Contact page edited section by section like clients: Client (client + role) and Details (name, email, phone, address)
- [x] Client Job page edited section by section: Details (name, type, status), Location, Notes. Client is shown but can't be changed after creation
- [x] Deploy `firestore.rules` (adds `client-jobs`) – needed before Client Jobs can be read or saved

**Finish**
- [x] Automated checks with the Claude test accounts (create, link, unlink, delete): 28/28 pass, runs the app's real service code
- [x] Old client/contact data cleared (exported first)
- [x] Jobs section replaced by Work Orders (Phase 7)
- [x] Remove old client/contact views

**Tweaks (James, 2026-11-23, same as Users)**
- [x] Clients, Contacts and Client Jobs lists: view menu (Cards / Tiles / Table, saved per list; table on desktop only).
      Tables: Clients (name, type, phone, email, status), Contacts (name, linked to, role, phone, email), Client Jobs
      (name, type, client, status); sortable, a row opens the record, linked clients / vendors are links of their own
- [x] Client and contact cards: call / email / WhatsApp removed (on their pages only)
- [x] Contact card: button to the linked client (or vendor) page
- [x] Client card: Client Jobs button opens `/client-jobs?client={id}`, the list filtered to that client (filter open;
      closing it or choosing another client drops the link)
- [x] Clients table (2026-11-24): Jobs (all its Client Jobs) and Active orders (work orders not handed back) counts,
      sortable. Counted in the app, no stored lists: jobs by `clientId`, and only the active work orders are loaded
      (`status in` the active statuses), so finished orders never add to the cost. Loaded only when the table is shown
- [x] Client Job status **Silent** (2026-11-24): in use, but no active work order right now. Active will mean it has an
      active work order. Set by hand for now (the automation is in Tasks.md, Later). Silent jobs can still be chosen
      for work orders and quotes (only Inactive is hidden); badges everywhere use the shared status colours
- [x] Fix (live test, 2026-11-24): the app shell was cut in half (desktop) and the bottom menu jumped (phone) after
      Full → Simplified on a work order invoice. The browser scrolled the page itself (the lock only stops scrolling by
      hand), moving the whole shell up. Shell is now pinned to the screen (fixed inset-0, not when printing) and the
      locked body clips instead of hiding overflow. Checked headless: old code moved the shell 533px, now 0; print OK

## Phase 6 – Services and Items
Decisions (2026-11-11): item prices link to a specific service by id (like Jobs already do);
convert the 19 existing services in place; delete and re-add the 2 items (Pillow, Pillow Case).

**Data**
- [x] Service: `name, category, status (active/inactive), description?, prices[{unit, price}]` – prices always saved as numbers
- [x] Item: `name, category, status, sizes[], prices[{serviceId, unit, price? | sizePrices[{size, price}]}]`
- [x] Item price falls back to the service's default price when the item has none
- [x] One-off conversion of the 19 services: text prices → numbers, `default_prices` → `prices`, status active
- [x] Delete the 2 old items (they're in the export)
- [x] Items re-added in the new screens
- [x] Services and hooks on `createCrudService` / `createCrudHooks`; keep `getAllServices` working for the Jobs section

**Services screens**
- [x] List grouped or filtered by category, with search and status filter; add service
- [x] Service page with sections: Details (name, category, status, description) · Prices (unit + price list) · Items that use it · Record

**Items screens**
- [x] List with search, category and status filters; add item
- [x] Item page with sections: Details (name, category, status) · Sizes · Prices per service (one price, or a price per size) · Record

**Copy**
- [x] Copy button on item and service pages: opens a New item/service form with the details filled in; the copy also gets the sizes and prices (item) or default prices (service)

**Finish**
- [x] Automated checks with the test accounts (create, prices as numbers, item ↔ service link, fallback price): 20/20 pass
- [x] Jobs section still loads services (`getAllServices` kept; category field renamed `service` → `category`)
- [x] Remove old service/item views

## Phase 7 – Work Orders and basic collections
Decisions (2026-11-12): Jobs becomes Work Orders (`work-orders`) with the same data for now; Batches, Quotes,
Invoices and Templates start as basic named documents. Dashboard and Settings come after testing.

**Work Orders**
- [x] `WorkOrder`: reference, clientId, clientJobId, status, dateRequired/Received/Complete, bags, items, serviceIds
- [x] List with search, status and client filters; new work order (client → active client job → required date), reference made automatically
- [x] Page: Status (progress bar, "Mark as next stage", Received/Completed record the time) · Client (fixed) · Dates · Quantities · Services · Record
- [x] Old Jobs screens removed; `/jobs` links go to Work Orders (`views/orders` kept, with the old job service/types it uses)

**Basic collections: Batches, Quotes, Invoices, Templates**
- [x] One shared list page and detail page (`views/simple`), set up per section in `views/simple/sections.ts`
- [x] Add, rename and delete; search; Record section
- [x] Old placeholder pages and the old `views/template` starter removed; Templates added under Setup

**Finish**
- [x] Deploy `firestore.rules` (adds the five new collections; removes `jobs`)
- [x] Automated checks with the test accounts: 16/16 pass
- [x] Settings: new Page and tabs (General, Users, Data); `?tab=` kept in the address
  - General: Background animation on/off (saved per device, starts off)
  - Users: "User activity" placeholder (not functional yet)
- [x] Dashboard design with sample data (marked "Sample data"): greeting, headline "work orders in progress" with stages, 4 KPI tiles with sparklines, quick links, items processed chart, due soon, top clients, service mix, recent activity
  - Charts: one colour (accent-600) + grey, validated on the brand-950 chart surface; hover/tap values; table view on each chart
  - Overdue shown with icon + word, never colour alone
- [ ] Connect each dashboard widget to real data as its section is finished (sample data lives in `views/dashboard/sampleData.ts`) → moved to FeatureTasks.md, Phase 1 – Dashboard
- [ ] Later: real user activity log (who changed what, when)

## Finish the initial rework
- [x] README (project root) with setup, structure, how sections are built, data model, security and deploying
- [x] Clean-up of leftovers: `components/styles/theme.ts` (unused), `App.css`, `assets/react.svg`, `public/vite.svg`,
      empty `public/data/items.json`, unused `ProfileInitial` helper
- [x] Bubble background uses colour classes directly (animation on/off is in Settings)
- [x] `views/orders` removed, with `ui/Theme.tsx`, `ContentPlaceholder`, `job_service.ts` and `job_interface.ts` (old theme system gone)
- [x] Review of the whole rework (findings below)
- [ ] Deploy the latest hosting build and check on phone and desktop (James)
- [x] Push `rework` to GitHub
- [ ] Merge `rework` into `dev`, then `main` (James)

### Review findings (2026-11-12)
- [x] Delete protection: `services/relationships.ts` lists what uses each record; clients and client jobs can't be deleted while work orders use them, services while items or work orders do (checked in the service layer)
- [x] Work order numbers (WO-0001…) from a counter, set in the same transaction as the order; the reference stays as a label
- [x] Login page rebuilt: labels, show/hide password, plain-word errors, signed-in users go straight to the app (forgot password: Later)
- [x] A login without a user record only sees "Your account isn't set up" (users are only created/deleted with both by the Cloud Functions)
- [x] Rules deployed (adds `counters`), existing work order numbered WO-0001, `serviceIds` filled in on all 11 items, checks pass
- [ ] Delete/edit buttons show for every role, and the rules let any staff change any record: next stage (roles and permissions)
- [ ] Speed: moved to Later
- [x] PWA: dark blue launch screen and theme colour, 192px + 512px icons, Apple home-screen icon, no white flash while loading, Bubble3D font cached for offline
- [x] Two permission tables to keep in step (app and Cloud Functions): noted, consider one source later

## Later
- [ ] Speed: load each section only when it's opened (lazy routes), so the first load on phones is faster (the app is one 730 KB+ file now)
- [ ] Roles and permissions: who can see, edit and delete what, in the screens and in the security rules
- [ ] Forgot password (needs email sending set up)
- [ ] Batches, Invoices, Quotes and Templates: real fields and workflows (now basic named records)
- [ ] Safe test setup so Claude can sign in and test without touching live data
  - Option A: Firebase Emulator Suite (Auth, Firestore, Functions) on this computer – needs Java
  - Option B: a separate free "dev" Firebase project in the cloud, if the emulators are too heavy for this machine
  - Test accounts for each role; password kept in a git-ignored file (e.g. `app/.env.test.local`)
  - Optional: Playwright for testing the screens with screenshots

---

## Notes
- **Users:** public sign-up is turned off. Users are added, edited and deleted only through the Cloud Functions in `functions/src/index.ts`, which check permissions first. The role/permission table is copied in `functions/src/permissions.ts` – keep it in step with `src/functions/user_functions.ts`.
- **Admin/normal tokens:** each login token carries a `role` custom claim. The app and the Firestore rules can check it straight from the token, without reading the `users` collection.
- **Deploying functions:** if it fails with "User code failed to load… Timeout after 10000", give it longer. PowerShell: `$env:FUNCTIONS_DISCOVERY_TIMEOUT=60; firebase deploy --only functions`
- **Cloud Functions** need the Firebase Blaze (pay-as-you-go) plan. Usage at this size should stay within the free allowance.
