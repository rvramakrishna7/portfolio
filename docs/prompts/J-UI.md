PROGRESS: Job Desk phase 1 [#########-] 99% | Prompt 3 of 4: J-UI-1 (split the admin into components, no visual change) | Done before this: J-CHANNELS, J-HACKATHONS | Next: J-UI-2 (the redesign)

NOTE FOR THE OWNER: this file holds TWO prompts, run them in order, one at a time, and push only after you have looked at the result. Part 1 changes no behaviour and no looks. Part 2 is the redesign.

==================================================================
PART 1: J-UI-1  Split AdminDashboard.tsx into components (no behaviour change)
==================================================================

Start your reply with exactly this line: `AGENTS.md read in full. Rules I must watch in this task: <list section numbers>.`
Then read AGENTS.md, docs/status.md, docs/decision-log.md.

WHY
src/app/admin/AdminDashboard.tsx is one huge file. A redesign on top of it is risky. First split it, with the same behaviour and the same looks, so Part 2 is safe.

DO
1. Read the whole file and write down (in your report) its state variables, handlers and tabs.
2. Move each tab body and each big sub-view into its own file under src/app/admin/components/ (for example JobsTab, PipelineTab, InboxList, JobCard, ContactFinderPanel, DraftPanel, SettingsTab, AnswersTab wrapper, HackathonsPanel stays where it is). Shared state stays in one small hook file src/app/admin/useAdminData.ts or stays in the dashboard if moving it changes behaviour. Pure helpers go to src/app/admin/lib/.
3. Keep every CSS class name, every id, every aria label, every visible text and every data-testid exactly the same. Keep every fetch URL and payload exactly the same.
4. Target: no file over 400 lines. AdminDashboard.tsx becomes the shell (auth state, tab switching, toasts).
5. No new dependency. No CSS change. No text change.

PROOF OF NO CHANGE
- Before you start, run the full Playwright admin specs and the unit tests and save the results.
- Take 1280 px and 375 px screenshots of every tab (logged-in seed state) BEFORE and AFTER and compare them with a pixel diff script you write in scripts/ (no new dependency; use Playwright's own screenshot comparison). Differences must be zero. If the pixel diff is not possible, say NOT RUN and explain.
- After the split, results must equal the saved ones. The known failures (three 503 admin-auth cases and the footer admin link test) must be the same, not more.

CHECKS: npm run lint, typecheck, npm test, check:flat, check:copy, check:numbers, build, Playwright. Paste real output.
Finish with the section 10 report. Do not push.

==================================================================
PART 2: J-UI-2  Redesign the Job Desk (calm, premium, simple)
==================================================================

PROGRESS line at the top of your reply: `PROGRESS: Job Desk phase 1 [#########-] 99% | Prompt 4 of 4: J-UI-2 (redesign) | Done before this: J-CHANNELS, J-HACKATHONS, J-UI-1`
First reply line: `AGENTS.md read in full. Rules I must watch in this task: <list section numbers>.`
Read AGENTS.md, docs/status.md, docs/decision-log.md, src/styles/globals.css (all admin classes), and the files from Part 1.

THE PROBLEM
The Job Desk looks dated and busy. Too many tabs, too many badges on every job, too many buttons showing at once. The owner uses it every day to: find jobs, decide quickly, find a contact, write the mail, send, and see replies. It should feel like a calm Apple or Tesla screen: one clear thing at a time, large type, lots of space, very few colours, nothing blinking.

DESIGN RULES (these come from AGENTS.md, do not break them)
- Flat solid colours only. No gradients, no blur, no backdrop-filter, no glow shadows (check:flat enforces it). Thin 1px borders and at most one very soft solid shadow for floating panels.
- Plain CSS with the existing tokens (--bg, --card, --text, --text-2, --border, --accent, --accent-ink, --ok, --error). You may ADD tokens (spacing scale, radius scale, type scale) in one block at the top of the admin CSS, no new dependency, no CSS framework, no icon library (inline SVG icons that you draw, simple 1.5px stroke, at most 12 of them, in one file src/app/admin/components/icons.tsx).
- Type: system font stack already used by the site. Sizes from a scale (12, 14, 16, 20, 28, 40). Body 15 or 16 px. Line height 1.5. Numbers in tabular figures.
- One accent colour used only for the primary action and the selected state. Status uses the text and a small dot, not coloured blocks.
- Motion: 150 to 200 ms ease for hover, focus and panel slide. Respect prefers-reduced-motion (no motion at all then). No loading shimmer tricks; a simple text "Loading" or a thin progress line is fine.
- Contrast AA for all text. Visible focus ring on every control. Touch targets at least 44 px on mobile. Works at 375, 768, 1024, 1280, 1440 px with no horizontal scroll.
- No emoji. No new copy that uses banned words (check:copy).

THE NEW FLOW (simplify to 5 places)
1. Today (home): one calm screen. Top: one sentence of status, for example "3 new jobs to review. 1 reply to read. 2 follow ups due." Then up to 3 big cards in order: Review new jobs, Replies and bounces to check, Follow ups due. Each card has one number and one primary button. Below: a small "Hackathons closing soon" strip (max 3) and the last import result (time and counts). Nothing else.
2. Jobs: a list in a single column on mobile and a list plus detail panel on desktop (two panes). Row = company, role, one line of why it fits or why it is risky, and at most 3 chips (for example "Fresher fit", "Remote", "New"). Everything else (geo, experience details, source, filter reason, description, raw text) lives in the detail panel under quiet section headings. Top of list: a segmented control with Inbox, Shortlist, Maybe, Hidden, and a search box. Keyboard: arrow keys move, S shortlist, X skip, Enter opens. Hidden jobs show the plain reason.
3. Outreach: the pipeline as a simple vertical stepper per job: Contact, Draft, Send, Reply. Only the current step is open; finished steps collapse into one line. Keep every existing function (Hunter contact finder with the risky/valid states, bounce banner, answer studio link, draft editor, send, check replies).
4. Hackathons: the panel from J-HACKATHONS, restyled with the same card language.
5. Settings: Channels, search keywords and filters, profile text, and a "Danger zone" section for destructive buttons. Collapse rarely used settings under headings.
The Answers tool (Answer Studio) becomes an action inside a job detail and also stays reachable from the top bar as "Answers".
Top bar: product name "Job Desk" on the left, five nav items (Today, Jobs, Outreach, Hackathons, Settings), and a Sign out text button on the right. On mobile use a bottom bar with the same five items (text labels, simple icons).

KEEP WORKING EXACTLY AS BEFORE
All API calls, payloads, business logic and text that tests assert on. Where a test selector or visible text must change because the design changes, DO IT DELIBERATELY: update the test, and list every changed selector and text in the report under "Intentional test changes" with the reason. The known stale e2e check about an admin link on the public home page is out of scope: do not touch the public site or its tests.
Do not change the public portfolio pages at all (src/app/(public) or equivalent), the login route, or any server code, except tiny read-only API additions the Today screen needs (for example one GET /api/admin/today that returns counts the client already can compute; prefer computing on the client from existing data first).

PROCESS (work in these slices, run the checks after each slice, report after each slice; do not push)
Slice A: tokens and base (spacing, type, radius, buttons, inputs, chips, cards, focus, reduced motion) in one admin CSS section; restyle shared components only.
Slice B: shell (top bar, mobile bottom bar, Today).
Slice C: Jobs list and detail panel, keyboard shortcuts.
Slice D: Outreach stepper.
Slice E: Hackathons and Settings restyle; remove dead CSS.
Delete CSS you no longer use (search for each class before deleting). Keep the CSS under a size you state in the report; do not make it larger than it is now by more than 10 percent.

SPEED AND QUALITY TARGETS
Admin first load JS must not grow by more than 15 percent compared with the build output before Part 2 (report both numbers from npm run build). Lighthouse (desktop and mobile) on the logged-in seed Jobs page: Performance 90 or more, Accessibility 100, Best practices 100 if the tool can run here; else NOT RUN. Run axe through Playwright (it is already used if present; if not, say so, do not add a dependency).

SCREENSHOTS (required, AGENTS.md 7b)
For Today, Jobs (list and detail), Outreach (each step), Hackathons, Settings, Sign in: 375, 768, 1024, 1280, 1440 px, light mode (and dark if the site already supports it). Save under docs/screens/j-ui/ and list them in the report. Put a before and after pair for Jobs at 1280 px in the report.

TESTS: update and extend the Playwright admin specs for the new nav, Today counts, Jobs keyboard shortcuts, detail panel, Outreach stepper, mobile bottom bar, reduced motion (emulate prefers-reduced-motion and assert no transitions), and a11y checks. All unit tests stay green.

CHECKS: npm run lint, typecheck, npm test, check:flat, check:copy, check:numbers, build, Playwright (all admin specs and the public specs). Paste real output. Known failures that are not yours must be named exactly, not hidden.
ACCEPTANCE: PASS (evidence) / FAIL / NOT RUN / PENDING OWNER CHECK for each of: tokens and flat rule, Today, Jobs list and detail, keyboard, Outreach stepper, Hackathons restyle, Settings, mobile bar, a11y, performance numbers, bundle size, screenshots, no change to public site.
Finish with the AGENTS.md section 10 report. Under "Decisions needed" list anything where you chose between two designs and why.
