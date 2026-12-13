# CLAUDE.md – qaryah-merch

Field merchandising system for Al Qaryah's egg department (Riyadh). The user is the department manager; talk to them in Saudi Arabic. All UI text is Arabic (RTL).

Full history, decisions, and the open to-do list are in `docs/سجل_المشروع.md`. Read it before starting work.

## Layout
- `claude-artifact/app.html`: **the single source of the UI**. It is a claude.ai Artifact page (no doctype/head) that uses `window.claude.use('db'|'user'|'assets'|'downloads'|'sample')`. It is published at https://claude.ai/artifact/EA4XspUSmBoXMpZE9evkcw.
- `index.html`: the standalone build served by GitHub Pages. **Generated, do not edit by hand.** Rebuild with `python3 tools/build_standalone.py` after changing `claude-artifact/app.html`.
- `runtime.js`: provides the same `window.claude.use(...)` API on top of Supabase (supabase-js 2.118.0 UMD). Handles the username/password login screen (username → `username@merch.qaryah.sa`), db (`docs` table: collection/id/data jsonb, realtime refetch), photos (`photos` bucket), CSV downloads, and AI via the `shelf-ai` Edge Function.
- `config.js`: Supabase URL plus publishable key (public by design), and `AI_ENABLED`.
- `supabase/1_schema.sql`: table, RLS, `is_admin`/`is_approved`/`doc_merge`, admin-by-username trigger, and the storage bucket. Idempotent.
- `supabase/2_branches.sql`: 5 regions and 257 branches, `on conflict do nothing`.
- `supabase/3_attendance.sql`: `is_supervisor()` and policies letting supervisors write `reviews` (uniform review / excused days). Idempotent.
- `supabase/4_privacy_challenge.sql`: v14 RLS. Reps read only their own branches, reports, POs/trips on their branches and their own `notifs`; `pricewatch` (daily brand challenge) is first-write-wins: only admins can update or delete it. Idempotent.
- `supabase/5_empnotes.sql`: v15/16 RLS. `empnotes` (manager notes about employees) is readable by admins only. Idempotent.
- `supabase/6_open_branches.sql`: v20 launch mode. `open_branches()` reads `settings/access.openBranches` (default true); when on, every approved coordinator reads all branches and `my_branch()` is true for any branch. Run after upgrade_v16. Idempotent.
- `supabase/7_trip_driver.sql`: v22. The coordinator chosen as a trip's driver (`trips.driverUid`) reads and updates that trip even when branches are closed. Run after 6. Idempotent.
- `supabase/10_admins.sql`: v28. `list_admins()` and `set_admin(target, make)` (admins only; cannot remove yourself or the last admin). The Team page uses them through `window.APP_ADMINS` (standalone only) to grant or revoke system admin. Idempotent.
- `supabase/11_reps.sql`: v30. Sales rep role (`roles.role='rep'`, `roles.coordUids`): `is_rep()`/`rep_of(coord)`; reps read all reports, followups and branches, and the POs created by their coordinators; they write `followups` as themselves (issue follow-ups and PO follow-ups `followups/po__{poId}`). Idempotent.
- `supabase/upgrade_v16.sql`: 3 + 4 + 5 combined in one run (for a database that only has 1 and 2). Idempotent.
- `supabase/upgrade_all.sql`: 3 + 4 + 5 + 6 + 7 + 10 combined (latest RLS in one run, for a database that only has 1 and 2). Idempotent. Prefer this over the numbered files.
- `supabase/functions/shelf-ai/index.ts`: Deno Edge Function. Calls Claude through `@anthropic-ai/sdk` (`claude-opus-5-5`, `fallbacks: "default"`); the key lives in Supabase secret `ANTHROPIC_API_KEY`.
- `tools/export_all.py`: full Supabase export for handover (docs table as JSON/CSV, admins, auth users without passwords, all photos, manifest with SHA-256, zip). Stdlib only; reads `SUPABASE_URL` and `SUPABASE_SECRET_KEY` from env.
- `docs/تسليم_IT.md`: IT handover document (inventory, ownership transfer, export, security notes, sign-off checklist).
- `data/`: original branches Excel, the organized archive workbook, and `seed/` JSON (the records as loaded).
- `manifest.webmanifest`, `sw.js`, `icons/`: PWA install with the Al Qaryah logo.

## Rules
- Keep both versions working from the one UI source. Standalone-only behavior goes behind `window.APP_STANDALONE` / `window.APP_SIGNOUT` / `window.APP_IMG` checks.
- Document paths are always two segments (`collection/id`). The runtime does not support sub-collections.
- Never commit secrets: no `service_role` key, no DB password, no Anthropic key, no user passwords.
- Brand colors: red `#AC1F23`, cream `#F2EDD9`/`#FBF8F0`, yellow `#E7B13A`, and secondaries `#7A1318`/`#661720`. Do not distort or recolor the logo.
- After UI changes:
  1. Rebuild `index.html`.
  2. Republish the Artifact from `claude-artifact/app.html`.
  3. Commit and push to `main` (GitHub Pages deploys from `main` root; `.nojekyll` is present).
- This cloud environment cannot reach `*.supabase.co` or `*.github.io`, so verify against those through the user.
