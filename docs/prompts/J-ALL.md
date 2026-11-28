PROGRESS: Job Desk phase 1 [#########-] 99% | MASTER prompt: build everything end to end | 5 tasks: J-CHANNELS, J-SEARCH, J-HACKATHONS, J-UI-1, J-UI-2

MASTER TASK J-ALL: build the whole Job Desk upgrade in one session, in order

Start your reply with exactly this line: `AGENTS.md read in full. Rules I must watch in this task: <list section numbers>.`
Read AGENTS.md, docs/status.md, docs/decision-log.md first.

Run these task files in this exact order. Each file is a complete spec with its own Step 0 gate, tests, checks and report. Follow each one exactly as written:
1. docs/prompts/J-CHANNELS.md
2. docs/prompts/J-SEARCH.md
3. docs/prompts/J-HACKATHONS.md
4. docs/prompts/J-UI.md PART 1 (split, no visual change)
5. docs/prompts/J-UI.md PART 2 (redesign)

Rules for the whole run:
- Commit locally after each task with `git add <specific files>` and a clear message. NEVER push. The owner reviews and pushes.
- After each task, run all checks, paste real output, and write the section 10 report for that task. Then start the next task without waiting, UNLESS a Step 0 gate fails or a check you cannot fix fails. In that case stop at once, report, and wait.
- If a source or provider does not work or its terms forbid it, drop it and say so. Never work around a block, never scrape a site that forbids it, never log in anywhere, never add a dependency.
- Migrations are numbered in order (010 channels, 011 hackathons; J-SEARCH may add 012). Plain SQL, no dollar-quote token anywhere.
- Never run anything against the production database. Never invent fixtures; if the network is unreachable, report it.
- Keep a running table at the end of your final report: task, commits, checks result, PASS/FAIL/NOT RUN/PENDING OWNER CHECK per acceptance item, decisions needed, intentional test changes.
- Update docs/status.md at the end with what is done and what the owner must check.
