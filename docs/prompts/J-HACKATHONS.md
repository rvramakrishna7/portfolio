PROGRESS: Job Desk phase 1 [#########-] 99% | Prompt 2 of 4: J-HACKATHONS (Hackathons section) | Done before this: J-CHANNELS | Next: J-UI-1, J-UI-2

TASK J-HACKATHONS: A "Hackathons" section in the Job Desk, showing only worthwhile hackathons

Start your reply with exactly this line: `AGENTS.md read in full. Rules I must watch in this task: <list section numbers>.`
Then read, in order: AGENTS.md, docs/status.md, docs/decision-log.md. This task is the private Job Desk under /admin. Rules that apply: 4.4 (flat, no gradients or blur), 4.8 (free only), 4.9 (no new dependency without a Proposed DEC), 4.10, 6, 6a, 7, 7a, 7b, 8, 9.

GOAL
Show the owner only hackathons that are worth his time. A hackathon qualifies only if ALL of these hold:
1. Free to join, always. Any registration fee, entry fee or paid ticket means reject.
2. It offers at least ONE of: cash prize money; electronic gadget prizes (laptop, phone, tablet, headphones, console, GPU, dev board and similar); a job, internship, PPO or interview opportunity given by the organiser or a partner company.
3. Not certificate-only. Certificates, swag, stickers, goodies, "recognition" and "exposure" do not count as a prize. Credits (cloud credits and similar) alone do not count either.
4. The owner can take part from India: online and open worldwide, online and open to India, or an in-person event in India. Reject events restricted to other countries or to students of one named college or company.
5. Not expired. Registration still open or the event not yet ended. Hide past events.

READ FIRST
src/lib/jobs/repository.ts (both repos stay in parity), src/lib/inbound/safe-fetch.ts, src/lib/inbound/telegram-channel.ts and src/lib/inbound/channel-import.ts (from J-CHANNELS, already merged), src/app/api/cron/search/route.ts, src/app/admin/AdminDashboard.tsx (tabs), scripts/db-migrate.mjs and db/migrations (plain SQL, never a dollar-quote token, not even in a comment; tagged-template sql only).

STEP 0 (stop-and-report gate, do this before writing any code)
Check each candidate source with your own tools, one by one. For each source report: URL tried, HTTP status, whether it is public without login, what robots.txt or the terms say about automated reading, a sample of 3 real records (title, prize, fee, deadline, mode, link), and a verdict WORKS / PARTIAL / DOES NOT WORK.
Candidates:
- Devpost: https://devpost.com/api/hackathons (query params for open status and order by deadline; check pagination and the fields for prize amount and themes).
- Unstop: its public listing JSON used by the website (find it in the page network calls; read only what a logged-out visitor can read).
- Devfolio: public hackathon listing.
- MLH: https://mlh.io/seasons/<current year>/events (official page, online and India events).
- Hack2skill and Dorahacks: check if a public listing exists.
- Telegram channels already seeded with kind 'hackathons' (WeMakeDevs, Hackathonlistworld) via the existing t.me/s/ reader.
Only build an adapter for a source whose verdict is WORKS or PARTIAL and whose terms allow reading. Never log in, never use a user session, never bypass a block, never scrape pages that robots.txt disallows. If a source says no, drop it and say so in the report.

WHAT TO BUILD
1. Migration db/migrations/011_hackathons.sql: table hackathons(id uuid primary key default gen_random_uuid(), source text not null, external_id text not null, title text not null, organizer text, url text not null, mode text check (mode in ('online','in_person','hybrid','unknown')), location text, fee_inr int, fee_known boolean not null default false, prize_text text, prize_cash_inr int, has_cash boolean not null default false, has_gadget boolean not null default false, has_job boolean not null default false, certificate_only boolean not null default false, deadline timestamptz, starts_at timestamptz, ends_at timestamptz, india_ok boolean not null default false, qualifies boolean not null default false, reject_reason text, why jsonb not null default '[]', status text not null default 'new' check (status in ('new','interested','registered','skipped','done')), raw jsonb, first_seen_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (source, external_id)).
2. src/lib/hackathons/classify.ts: a PURE function classifyHackathon(input) returning {qualifies, rejectReason, hasCash, hasGadget, hasJob, certificateOnly, feeFree, indiaOk, why[]}. Rules:
   - Fee: free only when the source states free or 0. If the fee is unknown the result is NOT qualified and reject_reason is "Fee not stated" (the owner can still see it in a separate "Unsure" list, see UI). Never assume free.
   - Prize reading: parse amounts in Rs, INR, lakh, crore, $, USD, EUR (convert USD at a constant in config with a comment; no live API). Cash counts when the amount is greater than 0. Gadget words list in src/config. Job words list: internship, PPO, pre-placement, hiring, job offer, interview opportunity, fast-track interview, recruiters. Do NOT count "career opportunities", "networking", "exposure", "mentorship" or "certificate" as job.
   - certificateOnly is true when the only benefits found are certificate, goodies, swag, credits, recognition, mentorship, exposure.
   - Fee words like "registration fee", "participation fee", "entry fee", "Rs 99" in text mean not free.
   - Ambiguous text goes to Unsure with a reason, never to Qualified.
   Table-driven tests with at least 30 labelled cases covering each rule, including tricky ones: "Prizes worth $10,000 in cloud credits" (credits only, reject), "Win a MacBook" (gadget), "Top 3 teams get internship interviews" (job), "Free to join, certificates for all" (certificate only, reject), "Rs 199 registration" (fee, reject), "Open to students of IIT Bombay only" (reject), "Prize pool 5 lakh" (cash, qualify), "Online, global" (india ok).
3. Source adapters, one file each in src/lib/hackathons/sources/, each exporting fetchX({fetchFn, deadline}) returning normalised raw items. Use safeFetch, 1 request per second per host, descriptive User-Agent, stop on HTTP 429 or 5xx, and record the error. Save real response samples as fixtures in src/lib/hackathons/__fixtures__/ and test every adapter against them with a fake fetch. Telegram hackathon posts go through the same classifier: use the post text as description and extract the first official link; a post with no clear link is skipped.
4. src/lib/hackathons/import.ts: importHackathons({repo, budgetMs}) runs enabled adapters, classifies, upserts by (source, external_id), updates a row when its text changed, keeps the owner's status on update, and marks past deadlines as expired by hiding them in queries (never delete rows). Return per-source counts: seen, qualified, unsure, rejected, error.
5. Repository methods in BOTH classes with parity tests: upsertHackathon, listHackathons({tab: 'qualified'|'unsure'|'saved'|'all', includeExpired?}), setHackathonStatus.
6. API (admin session plus origin check): GET /api/admin/hackathons?tab=..., PATCH /api/admin/hackathons/[id] with {status}, POST /api/admin/hackathons/import (maxDuration 60). Also call importHackathons at the end of /api/cron/search with the leftover time budget, and reply to the Telegram "run search" command with one more summary line.
7. UI: a new tab "Hackathons" in the Job Desk. Follow the current class naming and tokens (a later task restyles the whole admin, so keep the markup simple and in its own component file src/app/admin/HackathonsPanel.tsx; do not grow AdminDashboard.tsx beyond the tab wiring). A card shows: title, organiser, mode and location, deadline with days left, prize line, chips for "Free", "Cash prize", "Gadgets", "Job or internship" (only the ones that are true), the source name, and buttons: Open (new tab, rel noopener noreferrer), Interested, Registered, Skip. Sorted by deadline soonest first. Sub tabs: Qualified, Unsure (with the reject reason shown plainly), Saved (interested or registered). An "Import now" button with a result toast. Empty state text in plain English. No emoji.
8. Daily digest is NOT part of this task.

DO NOT
Log in anywhere. Use paid APIs or paid scrapers. Add a dependency. Treat unknown fee as free. Show expired events. Auto register. Change the jobs tabs. Run against the production database. Push.

TESTS: classifier table; each adapter against fixtures; import with InMemory repo including update-keeps-status and dedupe across two sources for the same event title and link; repository parity with the mocked Neon sql style used in classify.test.ts; API auth and origin; Playwright for the tab (qualified list, move to Saved, Unsure shows the reason) using the existing E2E seed approach with no live network.

CHECKS: npm run lint, npm run typecheck, npm test, npm run check:flat, npm run check:copy, npm run check:numbers, npm run build, then the relevant Playwright files. Paste real output.
ACCEPTANCE: PASS (evidence) / FAIL / NOT RUN / PENDING OWNER CHECK for: Step 0 source report, classifier rules, each adapter, dedupe, expired hidden, unknown fee not qualified, UI tab, cron integration.
Finish with the AGENTS.md section 10 report. Under "Decisions needed" list the sources that did not work and any rule you found too strict or too loose.
