import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { InMemoryStartupsRepository } from "./repository";
import { buildDmMessages, generateStartupEmailDraft, sendStartupDraftEmail } from "./draft";
import { readStartupWebsite } from "./site-reader";
import { LlmProvider } from "../llm/types";

describe("Startup Outreach Drafting & Site Reader (offline)", () => {
  let repo: InMemoryStartupsRepository;
  const prevSeed = process.env.E2E_SEED;

  beforeEach(() => {
    repo = new InMemoryStartupsRepository();
    process.env.E2E_SEED = "1";
  });

  afterEach(() => {
    process.env.E2E_SEED = prevSeed;
  });

  it("generates all 6 DM styles with verified candidate metrics and zero em dashes", async () => {
    const startup = await repo.createStartup({
      name: "VectorForge",
      description: "Builds reliable webhook workflows for AI agents.",
      industry: "AI",
      ycBatch: "SPRING 2026",
      tags: ["AI", "Developer Tools"],
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });

    const dms = buildDmMessages(startup, startup.contacts[0], "Engineering");
    expect(dms).toHaveLength(6);
    for (const dm of dms) {
      expect(dm.body).toContain("Aarav");
      expect(dm.body).toContain("VectorForge");
      expect(dm.body).not.toContain("\u2014");
    }
  });

  it("generates exact Three Highlights + 15-minute ask + PS email format deterministically", async () => {
    const startup = await repo.createStartup({
      name: "VectorForge",
      description: "Builds reliable webhook workflows for AI agents.",
      tags: ["AI", "Developer Tools"],
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });

    const result = await generateStartupEmailDraft({
      startup,
      contact: startup.contacts[0],
      roleTarget: "Engineering",
      templateKey: "three_highlights",
      siteSnippet: "Reliable webhook retries for production AI agents.",
      siteReadOk: true,
      provider: null,
    });

    expect(result.subject).toContain("Engineering @VectorForge |");
    expect(result.body).toContain("Hey Aarav,");
    expect(result.body).toContain("Some highlights:");
    expect(result.body).toContain("15-minute call");
    expect(result.body).toContain("Best,\nRamakrishna");
    expect(result.body).toContain("PS:");
    expect(result.body).not.toContain("\u2014");
    expect(result.sourcesUsed).toContain("Your profile");
    expect(result.sourcesUsed).toContain("VectorForge's site");
  });

  it("generates Day 4 and Day 7 follow-up bumps cleanly", async () => {
    const startup = await repo.createStartup({
      name: "VectorForge",
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });

    const day4 = await generateStartupEmailDraft({
      startup,
      contact: startup.contacts[0],
      templateKey: "followup_day4",
      originalSubject: "Engineering @VectorForge | 1,212 automated tests",
      provider: null,
    });
    expect(day4.subject).toBe("Re: Engineering @VectorForge | 1,212 automated tests");
    expect(day4.body).toContain("bumping this");

    const day7 = await generateStartupEmailDraft({
      startup,
      contact: startup.contacts[0],
      templateKey: "followup_day7",
      originalSubject: "Engineering @VectorForge | 1,212 automated tests",
      provider: null,
    });
    expect(day7.body).toContain("trial task");
  });

  it("uses injected LlmProvider when available and falls back safely on error", async () => {
    const startup = await repo.createStartup({
      name: "VectorForge",
      description: "Webhook orchestration.",
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });

    const mockProvider: LlmProvider = {
      completeJson: async () =>
        ({
          subject: "Engineering @VectorForge | 18.83 s to 3.35 s AI review",
          body: "Hey Aarav,\n\nI built Vouch.\n\nSome highlights:\n- 18.83 s to 3.35 s\n\nWould you be up for a 15-minute call?\n\nBest,\nRamakrishna\n\nPS: Nice webhook retries.",
        }) as never,
    };

    const llmRes = await generateStartupEmailDraft({
      startup,
      contact: startup.contacts[0],
      provider: mockProvider,
    });
    expect(llmRes.usedLlm).toBe(true);
    expect(llmRes.subject).toContain("3.35 s");

    const failingProvider: LlmProvider = {
      completeJson: async () => {
        throw new Error("simulated offline error");
      },
    };
    const fallbackRes = await generateStartupEmailDraft({
      startup,
      contact: startup.contacts[0],
      provider: failingProvider,
    });
    expect(fallbackRes.usedLlm).toBe(false);
    expect(fallbackRes.body).toContain("Some highlights:");
  });

  it("reads website HTML via injected fetcher and strips script/style tags", async () => {
    process.env.E2E_SEED = "0";
    const fakeFetcher = async () => ({
      ok: true,
      status: 200,
      finalUrl: "https://vectorforge.test",
      body: "<html><head><title>VectorForge</title><meta name='description' content='Agent webhook engine'></head><body><script>evil()</script><h1>Reliable retries</h1></body></html>",
    });

    const res = await readStartupWebsite("https://vectorforge.test", "fallback", fakeFetcher as never);
    expect(res.ok).toBe(true);
    expect(res.title).toBe("VectorForge");
    expect(res.snippet).toContain("Agent webhook engine");
    expect(res.snippet).toContain("Reliable retries");
    expect(res.snippet).not.toContain("evil()");
  });

  it("sends draft once via fake E2E mail setup and blocks duplicate sends", async () => {
    const startup = await repo.createStartup({
      name: "VectorForge",
      contacts: [{ name: "Aarav Mehta", role: "CTO", email: "aarav@vectorforge.test" }],
    });
    const draft = await repo.createDraft({
      startupId: startup.id,
      contactId: startup.contacts[0].id,
      kind: "email",
      templateKey: "three_highlights",
      roleTarget: "Engineering",
      subject: "Engineering @VectorForge | 1,212 automated tests",
      body: "Hey Aarav,\n\nSome highlights:\n- 1,212 automated tests\n\nBest,\nRamakrishna",
      recipient: "aarav@vectorforge.test",
    });

    const first = await sendStartupDraftEmail(repo, draft.id, 4);
    expect(first.ok).toBe(true);
    expect(first.draft?.status).toBe("sent");

    const second = await sendStartupDraftEmail(repo, draft.id, 4);
    expect(second.ok).toBe(false);
    expect(second.code).toBe("already_sent");
  });
});
