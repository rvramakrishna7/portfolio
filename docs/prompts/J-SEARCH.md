PROGRESS: Job Desk phase 1 [#########-] 99% | Task J-SEARCH (daily search-based job discovery, incl. LinkedIn posting links) | Order: J-CHANNELS, J-SEARCH, J-HACKATHONS, J-UI-1, J-UI-2

TASK J-SEARCH: Find new jobs every day through web SEARCH (not scraping), matched to the owner's resume

Start your reply with exactly this line: `AGENTS.md read in full. Rules I must watch in this task: <list section numbers>.`
Then read AGENTS.md, docs/status.md, docs/decision-log.md. Rules that apply: 4.8 (free only), 4.9 (no new dependency without a Proposed DEC), 6, 6a, 7, 7a, 8, 9.

GOAL
The owner wants LinkedIn postings, and postings on other job sites, to show up in the Inbox every day without anyone opening those sites. The allowed way is a SEARCH API: we send a query, the search engine returns title, snippet, link and date of PUBLIC pages, and we store only that. We never open, fetch, log in to or automate linkedin.com or any site whose terms forbid it. A job found this way usually has a thin description, so it goes through the existing "Experience not checked" path (badge, paste box, Read from link for non-LinkedIn sites).

STEP 0 (stop-and-report gate)
Verify with your own tools, today, and report for each: the current FREE quota and terms, whether it returns a date, and whether commercial/automated use is allowed:
- Google Programmable Search JSON API (site-restricted or whole web; dateRestrict)
- Brave Search API free tier
- any other free search API you can verify (for example SearXNG public instances are NOT allowed; do not use them)
- the existing Apify LinkedIn actor already wired in the project: read how it is used now and say whether it fits the owner's rules; do not extend it.
Choose the provider(s) that are free and permitted, define a SearchProvider interface so another can be added later, and add the key as a new optional env var (name it in the report; never commit keys). If no free permitted provider exists, STOP and report; do not scrape as a fallback.

WHAT TO BUILD
1. Query builder src/lib/search/queries.ts: from src/config/job-profile.ts (roles, skills, grad year, remote only, India) generate a rotating set of queries. Examples: `site:linkedin.com/jobs/view "full stack" OR "AI engineer" fresher remote India`, `site:linkedin.com/posts hiring "freshers" "AI" remote`, plus other boards (naukri, wellfound, instahyre, cutshort, internshala, unstop, foundit, hirist, workatastartup, remoteok, weworkremotely). Rotate so the free daily quota covers different queries each day; keep a per-day counter in the database and STOP before the quota. Date restrict to the last 7 days.
2. Result parser src/lib/search/parse-result.ts: from title and snippet extract company, role, location hint and posted date when present (LinkedIn titles look like "Company hiring Role in City"). Unparseable results are dropped, not guessed. Keep the original link; strip tracking params.
3. Ingest through the same path as other inbound jobs (processAndIngestInboundCandidates or the pipeline ingest, whichever the code already uses for external sources) with a source value of "search" (add it where the allowed sources are listed, update the Inbox views that key on source, and keep dedupe: the same job found by search, a channel and an alert email must stay one row). raw JSON stores query id and provider. The job card shows "via search".
4. LinkedIn rule, enforced in code and tests: no request is ever made to a linkedin.com host by this feature; a test fails if fetchDescriptionFromUrl or any adapter is called with one. Thin LinkedIn jobs show the paste box.
5. Rules and AI: the same rule filters and the AI experience judge run when the snippet is long enough; short ones get the "Experience not checked" badge. Respect the AI call budget per run.
6. Trigger: end of /api/cron/search (use the remaining time budget, read how the route authenticates first), a button "Search the web now" in Settings, and the Telegram "run search" command (summary line gets "Web search: N new").
7. Settings: a small panel to see today's query count against the quota, last error, and enable or disable the feature.
8. Tests: query rotation and quota stop, parser table (at least 20 real-looking LinkedIn/Naukri/Wellfound titles and snippets, plus junk), dedupe across sources, the no-linkedin-fetch guard, repo parity, API auth. Use a fake provider; no live network in tests.

DO NOT
Fetch or scrape linkedin.com, log in anywhere, use a session cookie, use a headless browser against a job site, add a dependency, use paid search, or push.

CHECKS: npm run lint, typecheck, npm test, check:flat, check:copy, check:numbers, build, relevant Playwright. Paste real output.
ACCEPTANCE: PASS (evidence) / FAIL / NOT RUN / PENDING OWNER CHECK for: Step 0 provider report, quota stop, parser, dedupe, no-linkedin-fetch guard, thin job flow, cron integration, Settings panel.
Finish with the AGENTS.md section 10 report. Under "Decisions needed" list the provider chosen and its limits (queries per day).
