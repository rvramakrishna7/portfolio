import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { InMemoryStartupsRepository } from "./repository";
import { checkStartupInboxReplies, runDueStartupFollowups } from "./followups";

describe("Startup Inbox Reply Detection & Automatic Day 4 / Day 7 Follow-ups (offline)", () => {
  let repo: InMemoryStartupsRepository;
  const prevSeed = process.env.E2E_SEED;

  beforeEach(() => {
    repo = new InMemoryStartupsRepository();
    process.env.E2E_SEED = "1";
  });

  afterEach(() => {
    process.env.E2E_SEED = prevSeed;
  });

  it("auto-marks waiting sent threads as replied when recipient appears in Gmail IMAP senders", async () => {
    const s = await repo.createStartup({
      name: "VectorForge",
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });
    const draft = await repo.createDraft({
      startupId: s.id,
      contactId: s.contacts[0].id,
      kind: "email",
      templateKey: "three_highlights",
      roleTarget: "Engineering",
      subject: "Engineering @VectorForge | 1,212 automated tests",
      body: "Hey Aarav,\n\nQuick note.",
      recipient: "aarav@vectorforge.test",
    });
    await repo.claimDraftForSend(draft.id, 4);

    const res = await checkStartupInboxReplies(repo, {
      fetchSenders: async () => new Set(["aarav@vectorforge.test"]),
    });

    expect(res.checked).toBe(1);
    expect(res.matched).toBe(1);
    expect(res.matchedDraftIds).toEqual([draft.id]);

    const updated = await repo.getDraftById(draft.id);
    expect(updated?.status).toBe("replied");
    expect(updated?.repliedAt).not.toBeNull();
    expect(updated?.followupDueAt).toBeNull();
  });

  it("drafts and optionally auto-sends due Day 4 follow-ups without duplicating", async () => {
    const s = await repo.createStartup({
      name: "VectorForge",
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });
    const draft = await repo.createDraft({
      startupId: s.id,
      contactId: s.contacts[0].id,
      kind: "email",
      templateKey: "three_highlights",
      roleTarget: "Engineering",
      subject: "Engineering @VectorForge | 1,212 automated tests",
      body: "Hey Aarav,\n\nQuick note.",
      recipient: "aarav@vectorforge.test",
    });
    await repo.claimDraftForSend(draft.id, 4);
    // Make it due in the past
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    await repo.updateDraft(draft.id, { followupDueAt: pastIso });

    const run1 = await runDueStartupFollowups(repo, { autoSend: true });
    expect(run1.dueFound).toBe(1);
    expect(run1.drafted).toBe(1);
    expect(run1.sent).toBe(1);

    // Second immediate run should find 0 due (parent cleared, new Day 4 has future Day 7 due date)
    const run2 = await runDueStartupFollowups(repo, { autoSend: true });
    expect(run2.dueFound).toBe(0);
    expect(run2.drafted).toBe(0);
  });
});
