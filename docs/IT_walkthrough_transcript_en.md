# Al Qaryah Coordinator Tracking: IT walkthrough (transcript)

Text shown on screen in the walkthrough video, in order. Demo data is fake; the UI is the real `claude-artifact/app.html` running on `tools/demo/mock-runtime.js`.


## Introduction

**Slide: Al Qaryah · Egg Department · Riyadh**

- Coordinator Tracking System
- A complete technical walkthrough for the IT team
- Architecture · data model · security · every screen for the Manager and the Coordinator · how to develop and deploy
- App version 25 · December 2026

**Slide: What the system does**

- A mobile-first web app (installable PWA) that tracks merchandising coordinators in supermarket branches across Riyadh.
- Field work it records
- Daily shift start / end selfie in uniform, with time and GPS
- Branch visits: shelf photos before / after, stock, shelf prices, out-of-stock, issues, promotions, competitor prices
- Optional AI reading of shelf photos (Claude)
- Purchase orders (PO), trucks, trips and delivery stops
- Price challenge: first to photograph a brand's prices wins points
- Monthly points, tiers and incentive
- Facts
- 5 regions, 271 branches (270 active), 9 chains
- Three roles: Coordinator (merch), Supervisor, Manager
- Three languages: Arabic (RTL, default), Urdu, English (LTR)
- Data is always stored in Arabic; translation happens on screen only
- One UI source file, two hosting targets
- No build step, no framework install: Preact + htm from a CDN


## Architecture

**Slide: Architecture**

- One UI source, two runtimes that expose the same window.claude.use(...) API.
- UI · claude-artifact/app.html
- Preact + htm (standalone UMD from jsDelivr)
- All screens, logic, translations (UR / EN dictionaries)
- ~3,100 lines, single file
- tools/build_standalone.py wraps it into index.html (adds doctype, PWA tags, supabase-js, config.js, runtime.js)
- runtime.js (standalone)
- Implements window.claude.use('db' | 'user' | 'assets' | 'downloads' | 'sample') on Supabase.
- Login / sign-up screen.
- username → username@merch.qaryah.sa
- config.js: URL + publishable key + AI_ENABLED
- Supabase
- Auth (email/password, no confirmation)
- Postgres: one table public.docs + RLS
- Realtime on docs
- Storage: bucket photos (public)
- Edge Function shelf-ai → Claude API
- Hosting
- GitHub Pages from main root (.nojekyll). Static files only: index.html, runtime.js, config.js, sw.js, manifest, icons.
- Second target (prototype)
- The same app.html runs as a claude.ai Artifact, where claude.ai itself provides db, users, photo storage and AI. Scheduled to be switched off after handover.

**Slide: The runtime API contract**

- Everything the UI needs from a backend. Replace runtime.js and the UI keeps working.
- Call | Meaning in runtime.js (Supabase)
- db.doc('col/id') | get / set / update / delete / onSnapshot. Paths are always two segments; no sub-collections. update calls RPC doc_merge (jsonb || merge).
- db.collection(c) | where(field, op, value) → filter on data->>field; orderBy, limit; pages of 1,000 rows.
- onSnapshot | Realtime channel on public.docs; any change in a collection re-runs that collection's queries (350 ms debounce).
- user | id() = auth uid; canEdit() / isOwner() = RPC is_admin() → manager.
- assets | Upload to Storage photos/<uid>/<date>/<time>.jpg; the asset id is the storage path; APP_IMG(id) → public URL.
- downloads | save({filename, data}) → browser download (CSV, JSON backup, xlsx).
- sample | Only if AI_ENABLED: posts prompt + images (base64) to Edge Function shelf-ai; sample.json parses JSON out of the answer.
- Standalone-only behaviour is guarded by window.APP_STANDALONE, APP_SIGNOUT, APP_IMG, APP_USERNAME.


## Data model

**Slide: Data model · table public.docs**

- Primary key (collection, id) · content in data jsonb · updated_at, updated_by.
- Collection | Document id | Content
- settings | lists · hr · access · app · backup | Products and option lists · shift, uniform, weights, tiers, challenge · openBranches · APP_VERSION · last backup
- regions / branches | north… / chain-code | Region supervisor and areas · branch chain, code, area, regionId, merchUid, visitDays[], active
- profiles / roles | uid | Name, mobile, employee no., city, username · approved, role, code, supervisorUid, custom shift
- reports | {date}_{uid} | One per coordinator per day: visits[], shiftIn/shiftOut (photo, time, GPS), challenges, status
- followups / reviews | {reportId}__{visitId} / {date}_{uid} | Issue follow-up status · uniform review and excused days
- pos / trucks / trips | random | Purchase orders (items, received, status) · trucks with driver · trips with ordered stops[]
- pricewatch | {cycle}_{chainKey} | Price challenge reading; first write wins, locks the brand for the cycle
- notifs / empnotes | random | Update requests to an employee · manager-only notes about employees
- Also: public.admins, public.admin_usernames (default admin), auth.users, Storage bucket photos.


## Security

**Slide: Security · Row Level Security**

- Rules live in the database, not in the UI. Latest rules: supabase/upgrade_all.sql (files 3 to 7).
- Helper functions (security definer)
- is_admin(): uid in admins (filled by a trigger when username is in admin_usernames)
- is_approved(): roles/{uid}.approved
- is_supervisor(): approved and role = supervisor
- open_branches(): settings/access.openBranches, default true (launch mode)
- my_branch(id), my_trip(stops)
- doc_merge(c, i, patch): partial update
- What each role can do
- Not approved: own profile/role and settings only
- Coordinator: own reports, follow-ups, reviews, notifications; branches (all while launch mode is on); POs and trips on their branches, or trips they drive; pricewatch insert only
- Supervisor: reads everything except empnotes; writes reviews, notifs, POs, trips
- Manager: everything
- Photos: upload only into your own uid folder
- Known gaps to decide on
- Supervisor "own team only" is filtered in the UI (SUP_SCOPE), not in RLS · bucket photos is public (random URLs) · the repository is public and contains data/ with branch files.


## Accounts

**Slide: Accounts and roles**

- How someone becomes a Manager or a Coordinator.
- Manager account
- Sign up with a username listed in admin_usernames (default admin)
- Trigger on_auth_user_created inserts the uid into admins
- To add another manager: insert the username before sign-up, or insert the uid into admins
- Manager is exempt from the profile completeness check
- Coordinator account
- "New employee? Create account" on the login screen
- Required: username (a–z 0–9 . _ -), password 8+, full name (2+ words), mobile 05xxxxxxxx (Arabic / Urdu digits and +966 accepted), employee no., city
- Writes profiles/{uid}; sees a "waiting for approval" screen
- Manager approves from Team: role + unique code → roles/{uid}
- Password reset: SQL on auth.users (see deployment guide)


## New employee

### Waiting for approval

A new employee who just signed up sees this screen. The app finds a profile but no approved role, so Pending is shown and nothing else loads. In the standalone version the sign-up form itself lives in runtime.js, before the app starts.

```
App(): !role → <Pending/>
myRole(): roles/{uid}.approved ? role : null
profileDone(): name 2+ words, 05xxxxxxxx,
  employee no., city
```

### Language switch

Every screen, including this one, can switch between Arabic, Urdu and English. The choice is stored in the browser (localStorage lang) and the page reloads. English also flips the layout from right-to-left to left-to-right.

```
setLang(l) → localStorage.lang → reload
startTr(): MutationObserver translates text nodes,
  placeholder, title, aria-label
[data-notr] = never translate
```


## Coordinator

### The coordinator's phone

Now we log in as a coordinator. This is the phone layout the field team uses every day. The tabs across the top are fixed per role in the TABS object. The bell shows open update requests from the manager.

```
viewRole() = "merch"
TABS.merch = today, challenge, history,
  pos, trips, rules, account
```

### Start guide

The question-mark button opens a step-by-step guide for the role. It opens by itself the first time each version is used, and it moves to the tab each step talks about.

```
GUIDE.merch / supervisor / manager
shown once per key "guide25:<role>"
```

### Supervisor card and challenge strip

At the top: the coordinator's supervisor with a copy button for the mobile number. Below it a strip says how many brands are still open in the price challenge right now.

```
MyCard: supOf(uid) → roles.supervisorUid
  else region.supervisorUid
chainsFor().mine minus pwOn(today)
```

### Your day's steps

A five-step tracker: shift start photo, visits, our shelf prices, shift end photo, send report. Ali has done three of five. Each step is computed from today's report document.

```
DaySteps: rep.shiftIn, rep.visits.length,
  visits.some(pricesDone), rep.shiftOut,
  rep.status === "submitted"
```

### Shift start: live camera only

The shift start is a selfie in uniform. Time and GPS are captured automatically. Only a live camera photo is accepted: a file older than 3 minutes is rejected, so gallery photos cannot be used. Late or on time is calculated against the employee's shift and grace period.

```
ShiftBtn: <input capture="user">
camFresh(f): |now - lastModified| ≤ 3 min
reports/{date}_{uid}.shiftIn =
  { t, hm, photo, fresh, loc{lat,lng,acc} }
```

### Today's numbers and schedule

Four counters, then the branches scheduled for today. A branch is scheduled when today's weekday is in its visitDays. Tapping a scheduled branch starts a visit for it; a visited one opens the saved visit.

```
planned = my branches where
  visitDays.includes(weekday(date))
my = branches.merchUid === uid
```

### Recording a visit

Now we record a new visit. The form has eight sections. A draft is saved on the phone after every change, so nothing is lost if the app closes.

```
VisitEditor · draft in localStorage
  "draft:<reportId>:<visitId>"
blankVisit(): internal, shelf, damaged,
  face, prices, oos, issues, promo, comp
```

### Branch search

Branch picking is a search box, not a long list. It accepts branch number, chain, district, Arabic or English chain names, and ignores spelling variants. Chain buttons filter by chain. Enter picks the first result.

```
BranchPick → searchBranches(list, q)
normalises ة/ه ى/ي hamza, "ال",
Arabic/Urdu digits, panda/othaim…
branch label = chain + code – name
```

### Shelf photos and AI reading

Shelf photos before and after merchandising, again from the live camera. When AI is enabled, each new photo is sent to Claude, which returns a summary, a score out of 100, and our products, prices, competitors and issues it can see.

```
Photos → assets.upload(blob) → id
analyzeShelf(): up to 4 images +
  prompt → sample.json(...)
standalone: Edge Function "shelf-ai"
  AI_ENABLED is false in production
```

### Fill the form from the reading

One button copies what the AI read into the empty fields only. Anything the coordinator already typed is kept. The coordinator still reviews before saving.

```
applyAI(v, v.ai) → fills empty fields
v.ai = { summary, summaryEn, summaryUr,
  score, condition, actionsEn, products,
  competitors, issues, promo }
```

### Stock and shelf prices

Per product: internal stock, on shelf, damaged, shelf price and an out-of-stock tick. Our shelf prices are required once a day: the first visit of the day cannot be saved without a price for every product that is not out of stock. A price above 100 is rejected as a typing slip.

```
QCOLS = internal, shelf, damaged
pricesDone(v), PRICE_MAX = 100
robustP(): drops outliers vs. median
```

### Issues, promotion, competitors, notes

Then branch issues as chips, a promotion on our products, optional competitor prices, and free notes. Issues raised here appear on the manager's follow-up page.

```
v.issues[] from settings/lists.issueTypes
v.promo{active,type,price,from,to}
v.comp[]{brand, vs, desc, price, promo}
```

### Save

Saving writes the whole day's report document again with the visit added. The visit appears in Today's Visits.

```
put("reports/{date}_{uid}", {...rep,
  visits:[...] sorted by time})
RLS: data.uid must equal auth.uid()
```

### Update requests from the manager

The bell lists requests from the manager or supervisor, for example "retake the shelf photo". Each opens the exact item. When the coordinator edits and saves it, the request closes by itself.

```
notifs/{id} = { to, from, kind, msg,
  ref{date, visitId | poId}, status }
kind: report, visit, po, shift, general,
  challenge · closeNotifs() on save
```

### Shift end and sending the report

At the end of the day: the shift end selfie, the day's challenges, and Send. The report cannot be sent without the shift end photo, or without shelf prices in at least one visit.

```
submit("submitted"): requires shiftOut
  and pricesOk (settings/hr.requirePhotos)
status: draft → submitted
  (returned → resubmittedAt)
```

### Price Challenge

The price challenge rewards the first coordinator who photographs the egg price shelf of a brand. The brand then locks for everyone until the next cycle. Cycles are 2 days by default, counted from 29 November 2026.

```
pricewatch/{cycleOf(today)}_{chainKey}
cycleOf(d) from PW_EPOCH 2026-11-29,
  settings/hr.challengeDays (default 2)
first write wins: RLS lets only managers
  update or delete
```

### Submitting a challenge reading

The coordinator picks the branch, takes the photo, types competitor prices and sends. The app re-checks that nobody locked the brand a second earlier. Winning shows a celebration and the points.

```
ChallengeSheet.submit(): ref.get() → if
  exists: "someone beat you" · else put()
points = settings/hr.challengePts (5)
```

### My Record

My Record lists the coordinator's past daily reports, newest first, with status. Opening one shows every visit with its photos.

```
myReports: reports where uid == me,
  orderBy date desc, limit 120
```

### Purchase order from the field

Coordinators can raise a purchase order for a branch: quantity per product in cartons, delivery date and optional photos. It goes to the manager with status awaiting approval. Pending orders are not counted as delivered quantity.

```
pos/{id} = { number, branchId, orderDate,
  deliveryDate, items{pid:n}, received{},
  status: "pending", byRep: true }
RLS: my_branch(branchId) and status in
  (pending, delivered, partial)
```

### Trucks

A coordinator sees trips that stop at their branches, or trips they drive. The driver is a coordinator chosen by the manager. They mark each stop as arrived or unloaded.

```
trips/{id}.driverUid = coordinator uid
stops[]{branchId, eta, status, at, by}
RLS: my_trip(stops) or driverUid = me
  (supabase/7_trip_driver.sql)
```

### Requirements and incentives

This page explains how points are earned this month: a points ring, the tier ladder and how far to the next tier, today's tasks, the five criteria with their weights, the uniform checklist and badges.

```
scoreFor(uid, from, to): weights
  schedule 30 · punctual 20 · uniform 15
  shelf 15 · reports 20
tiers 90/80/70/0 → % of settings/hr.bonus
```

### My Account

Personal details, username, supervisor, the branches linked to this coordinator with their visit days, and sign out.

```
Account: profiles/{uid}, roles/{uid}
APP_USERNAME, APP_SIGNOUT (standalone)
```


## Supervisor

### Supervisor in one minute

A supervisor sees the manager's pages, but only for the coordinators assigned under them. Saeed supervises Ali and Mahmoud, so My Team shows those two. Approvals, editing people and settings stay with the manager.

```
supTeam(): roles where supervisorUid == me
SUP_SCOPE filters reports, followups,
  reviews, pos, trips, notifs on arrival
(UI filter; RLS lets supervisors read all)
```

### Uniform review

Supervisors review each shift photo against the uniform standard, mark failed items, or record an excused day. This feeds the uniform and attendance points.

```
reviews/{date}_{uid} = { uniform{ok,
  fails[], note}, excused{reason}, by, at }
RLS: is_supervisor() (3_attendance.sql)
```


## Manager

### Quick Overview

The manager's first page. Three counters split the team into all good, needs attention and late or not started. "Needs your decision" collects everything waiting: new registrations, purchase orders, uniform photos, open issues and returned reports.

```
Follow(): traffic light per coordinator
  from today's report, shiftStat(),
  open notifs and issues
```

### Approve a purchase order

Orders raised in the field, including the one Ali just sent, wait here. Approve or reject in one tap. The order can also be opened to change quantities, or returned to the coordinator with a note, which sends him a notification.

```
POSheet(mgr): status pending →
  approved | rejected, decidedBy, decidedAt
ReturnBtn → notifs + status "returned"
```

### Team today

Every coordinator with a colour, shift time, visits so far, and buttons to call or send an update request. The price challenge board shows who locked which brand.

```
ReturnBtn(kind "general") → sendNotif()
call link: tel: from profiles.phone
```

### Dashboard

Ten KPI tiles for the selected day, brand coverage for today, 7 days or the month, alerts needing action, branches not visited, team, issues, quantities by product and today's deliveries.

```
Dash(): KPIs over S.reports for date
chainStats(): per chain registered,
  visited, coverage %, cartons ordered vs
  unloaded · buildAlerts(date)
```

### AI daily summary

With AI enabled, the manager can ask for a written summary of the day: what needs action, prices, and who did well. The prompt sends today's data as JSON and asks the model not to invent numbers.

```
AiBrief: sample(prompt + JSON ctx
  (≤ 60k chars), {onText}) streaming
```

### Alerts and the CEO report

Alerts are rules, not AI: branches not visited in 7 days, repeated out-of-stock, late deliveries, short deliveries, low shelf ratings, no shift photo, lateness and uniform violations. The CEO report button builds a real Excel file with five sheets.

```
buildAlerts(): rule list, bad before warn
CeoSheet → ExcelJS 4.4.0 loaded on click
  from cdnjs (fallback jsDelivr)
```

### Attendance & Incentives

Daily attendance: who started on time, late, no start photo, left early, and uniform pending review. The monthly tab gives each coordinator points, tier, incentive amount and a suggested action from the number of violation days, with CSV export.

```
Hr(): shiftStat() per report
scoreFor() → tier, bonusOf(), actionOf():
  1–2 verbal · 3–4 written · 5+ HR
```

### Team Performance

A ranking table per coordinator for any date range, region, branch or employee: schedule adherence, visits, sent reports, shelf rating, photo completeness, average visit length and issues spotted. Columns sort on click.

```
Perf(): over S.reports in range
widenRange(from) extends the live
  subscription if the range is older
```

### Visits

All visits with filters. Each visit gets a quality flag: missing photos, under 5 minutes, or no quantities. Opening a visit shows photos, the AI reading, stock, prices, issues and competitor prices, with the option to request an update.

```
flags(v): no before/after photo,
  < 5 min, no quantities
VisitDetail + FollowCtl
```

### Follow-up

Every visit with issues becomes a follow-up item: open, in progress or closed, with the action taken. Most frequent issues are summarised at the top.

```
followups/{reportId}__{visitId} =
  { status, note, branchId, uid, by, at }
```

### Competitor Prices

Competitor prices by brand from the challenge, our average shelf price per product, and comparisons from visits. Our price is taken from our own row in the same reading first, then the same branch, then the same chain. Wrong entries are listed so they can be corrected.

```
ourForPw(): same reading → same branch
  → same chain · robustP() median,
  drops > 100 and outside ½×–2× median
```

### Price Challenge (manager)

The manager sees all readings of the current cycle and can delete one to reopen a brand.

```
delete pricewatch/{cycle}_{chain}
  (admin only in RLS)
```

### Purchase Orders

All orders by delivery date and status: new, approved, loading, on the road, received, partially received, rejected. Each shows ordered against actually unloaded quantities. Orders can be linked to a trip.

```
PO_ST: pending, returned, new, approved,
  loading, onroute, delivered, partial,
  rejected · tripId links to trips
```

### Trucks & Trips

Trips for a day with an ordered route of branch stops and live status from the driver. A trip can pull in all branches that have purchase orders for that date, and its status moves those orders along.

```
TripSheet.save(): link POs on same date
  and stops; trip status loading/onroute
  → PO status
```

### Regions & Branches

Five regions with their supervisor and districts, then all 271 branches with search and filters by region, chain, category, coordinator and schedule. Bulk edit sets coordinator, region or visit days for all filtered branches. Log opens a branch's visit history.

```
branches/{chain-code}: name, chain, code,
  area, regionId, merchUid, repName,
  visitDays[], active · BulkSheet · BranchSheet
```

### Team: approving a new employee

New registrations appear at the top as soon as they sign up, with an alert. The manager approves as coordinator or supervisor. Here we approve Yousef as a coordinator.

```
RegCard → roles/{uid} = { approved:true,
  role, code, approvedAt }
RegWatch: toast on new profiles
```

### Team: edit details

Each employee card opens an editor: role, unique code, supervisor, linked branches, and an optional personal shift that overrides the team default for lateness and points. Employees can also be suspended or deleted.

```
TeamSheet → roles/{uid}: role, code,
  supervisorUid, shift{shiftStart, shiftEnd,
  grace, workDays}, disabledAt
```

### Manager notes

Private notes about an employee: positive, warning or general, with photos. Only managers can read them, enforced by the database.

```
empnotes/{id} = { uid, kind, text,
  photos, by, at } · RLS admin-only read
  (5_empnotes.sql)
```

### Settings

Launch mode: while on, every coordinator may pick any branch; turning it off restricts each coordinator to their linked branches, in the UI and in the database. Then our brand name, products, and the option lists used in forms.

```
settings/access.openBranches (default
  true) ↔ open_branches() in SQL
settings/lists: products, chains,
  branchTypes, competitors, issueTypes…
```

### Shift, uniform and incentives

Team shift times, grace, work days, the date points start, monthly incentive, uniform checklist and photos, criteria weights, tiers, and challenge points, cycle length and reward.

```
settings/hr: shiftStart, shiftEnd, grace,
  workDays, startDate, bonus, uniform[],
  weights, tiers[], challengePts,
  challengeDays, challengeReward
```

### Backup, exports and cleanup

Download a JSON backup of all 14 collections, restore it, export CSV files for Excel, build the CEO report, and delete data older than a date when the database fills up. Photos are not inside the JSON backup.

```
BACKUP_COLS (14) → JSON
  {app, version, createdAt, collections}
Archive: delete before date in reports,
  pos, trips, followups, reviews, …
```

### Try as Coordinator

The manager can switch to the coordinator view to test. Records made in this mode are marked demo and excluded from team statistics, and can be wiped with one button.

```
toggleDemo(): S.demo, localStorage
  demoMode · reports.demo = true
```

### Same screen in Arabic

Finally, the real default: Arabic, right-to-left. Everything you saw in English is the same screen, translated on the fly.

```
LANG = "ar" → startTr() not started
dir = rtl
```


## Developing

**Slide: How to change the app**

- The release routine used for every version so far.
- # | Step | Detail
- 1 | Edit claude-artifact/app.html | The only UI source. Never edit index.html by hand.
- 2 | Raise APP_VERSION | The manager's copy writes it to settings/app; every open phone sees a higher number and reloads itself.
- 3 | Add translations | New Arabic strings need entries in UR and EN (exact text) or URX / ENX (regex patterns). Untranslated text stays Arabic.
- 4 | python3 tools/build_standalone.py | Regenerates index.html. If runtime.js changes, bump the cache name in sw.js.
- 5 | Database changes | New idempotent SQL file in supabase/, run in the SQL Editor. New collection → RLS rule + BACKUP_COLS + export script.
- 6 | Push to main | GitHub Pages deploys from the root.
- Offline demo used for this video
- python3 tools/demo/build_demo.py then serve the repo and open tools/demo/demo.html?as=admin&lang=en (or as=ali, saeed, yousef). Real UI, in-memory fake backend, real branch list, no Supabase needed.

**Slide: Code map · inside app.html**

- Search these names to find each part.
- UR, EN, URX, ENX, trIn, startTr: translation by DOM MutationObserver
- DEF: default products and option lists
- S, bump, useS: global store and re-render
- boot, resub, ensureRangeSubs: live subscriptions (last 31 days, widened on demand)
- SUP_SCOPE, applyScope: supervisor team filter
- myRole, viewRole, scopeBranches, openBr
- TABS, App, Guide, UpdateWatch
- Today, VisitEditor, ShiftCard, AiPanel, analyzeShelf
- Follow, Dash, buildAlerts, BrandCoverage, CeoSheet
- Hr, HR(), scoreFor, ReviewSheet, Rules
- POs, POSheet, Trips, TripSheet, TrucksSheet
- Challenge, ChallengeSheet, cycleOf, PW_EPOCH
- Branches, BulkSheet, BranchPick, Team, TeamSheet, EmpNotes
- Config, HrConfig, Exports, Backup, Archive


## Operations

**Slide: Operations and handover**

- What IT takes over, and what still needs a decision.
- Run it
- Full export: tools/export_all.py (docs as JSON/CSV, admins, auth users without passwords, all photos, SHA-256 manifest, zip). Needs SUPABASE_URL + SUPABASE_SECRET_KEY.
- In-app backup JSON (no photos) and restore from Settings; dashboard warns after 7 days without a backup
- pg_dump of public, auth, storage for a full database copy
- Supabase free tier: 500 MB DB, 1 GB photos, pauses after 7 idle days → move to Pro
- Never commit secrets: no service_role key, DB password or Anthropic key
- Open items
- Real product and competitor lists (current ones are defaults)
- Visit days for branches; 5 duplicate customer numbers to review
- Default shift, grace and incentive values need approval
- AI is off in production: deploy shelf-ai, set secret ANTHROPIC_API_KEY, set AI_ENABLED: true
- Repository → company org, private; custom domain merch.qaryah.sa; everyone reinstalls the PWA after the move
- Full detail: docs/تسليم_IT.md and the handover .docx

**Slide: End of walkthrough**

- Source: claude-artifact/app.html · runtime.js · supabase/*.sql
- History of every decision: docs/سجل_المشروع.md
- Handover checklist: docs/تسليم_IT.md
- Al Qaryah · Egg Department
