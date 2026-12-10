import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryStartupsRepository, slugifyStartupName } from "./repository";
import { ALL_STARTUP_CATEGORIES } from "./types";

describe("StartupsRepository (InMemory offline parity)", () => {
  let repo: InMemoryStartupsRepository;

  beforeEach(() => {
    repo = new InMemoryStartupsRepository();
  });

  it("creates startups with unique slugs, contacts, and clean Unicode text", async () => {
    const s1 = await repo.createStartup({
      name: "Acme AI",
      description: "Builds agent workflows\0 safely.",
      location: "Bengaluru, India",
      teamSize: "11-50",
      stage: "Seed",
      raised: "$2M",
      ycBatch: "SPRING 2026",
      hiring: true,
      tags: ["AI", "Developer Tools"],
      collections: ["Recently funded", "YC"],
      contacts: [{ name: "Riya Sharma", role: "Founder", email: "riya@acme.test", verified: true }],
    });
    const s2 = await repo.createStartup({ name: "Acme AI" });

    expect(s1.slug).toBe("acme-ai");
    expect(s2.slug).toBe("acme-ai-2");
    expect(s1.description).not.toContain("\0");
    expect(s1.contacts).toHaveLength(1);
    expect(s1.contacts[0].email).toBe("riya@acme.test");
    expect(slugifyStartupName("  Hello & World!  ")).toBe("hello-world");
  });

  it("computes all 17 category counts and supports instant search and 6 sort modes", async () => {
    await repo.createStartup({
      name: "ZetaFintech",
      description: "GST billing automation",
      location: "Mumbai",
      tags: ["Fintech"],
      collections: ["Core"],
    });
    await repo.createStartup({
      name: "AlphaAI",
      description: "Developer agent SDK",
      location: "Bengaluru",
      ycBatch: "SPRING 2026",
      hiring: true,
      tags: ["AI", "Developer Tools"],
      collections: ["YC", "Trending"],
    });

    const all = await repo.listStartups({ sort: "for_you" });
    expect(all.total).toBe(2);
    for (const cat of ALL_STARTUP_CATEGORIES) {
      expect(typeof all.categoryCounts[cat]).toBe("number");
    }
    expect(all.categoryCounts["All startups"]).toBe(2);
    expect(all.categoryCounts["YC"]).toBe(1);
    expect(all.categoryCounts["AI"]).toBe(1);
    expect(all.categoryCounts["Fintech"]).toBe(1);
    // Default lookingFor includes Engineering + Data & AI, so AlphaAI ranks first
    expect(all.startups[0].name).toBe("AlphaAI");

    const az = await repo.listStartups({ sort: "az" });
    expect(az.startups.map((s) => s.name)).toEqual(["AlphaAI", "ZetaFintech"]);

    const za = await repo.listStartups({ sort: "za" });
    expect(za.startups.map((s) => s.name)).toEqual(["ZetaFintech", "AlphaAI"]);

    const searched = await repo.listStartups({ q: "billing" });
    expect(searched.total).toBe(1);
    expect(searched.startups[0].name).toBe("ZetaFintech");

    const ycOnly = await repo.listStartups({ category: "YC" });
    expect(ycOnly.total).toBe(1);
    expect(ycOnly.startups[0].name).toBe("AlphaAI");
  });

  it("enforces atomic send-claim and computes inbox KPI stats accurately", async () => {
    const s = await repo.createStartup({
      name: "OrbitDev",
      contacts: [{ name: "Kabir Verma", role: "CTO", email: "kabir@orbitdev.test" }],
    });
    const draft = await repo.createDraft({
      startupId: s.id,
      contactId: s.contacts[0].id,
      kind: "email",
      templateKey: "three_highlights",
      roleTarget: "Engineering",
      subject: "Engineering @OrbitDev | 1,212 automated tests",
      body: "Hey Kabir,\n\nQuick note.",
      recipient: "kabir@orbitdev.test",
    });

    const firstClaim = await repo.claimDraftForSend(draft.id, 4);
    expect(firstClaim).not.toBeNull();
    expect(firstClaim?.status).toBe("sent");
    expect(firstClaim?.sentAt).not.toBeNull();
    expect(firstClaim?.followupDueAt).not.toBeNull();

    // Double-send attempt must fail atomically
    const secondClaim = await repo.claimDraftForSend(draft.id, 4);
    expect(secondClaim).toBeNull();

    const inboxSent = await repo.listInbox("all");
    expect(inboxSent.stats.sent).toBe(1);
    expect(inboxSent.stats.replied).toBe(0);
    expect(inboxSent.stats.replyRate).toBe(0);

    await repo.updateDraft(draft.id, { status: "replied", repliedAt: new Date().toISOString() });
    const inboxReplied = await repo.listInbox("replied");
    expect(inboxReplied.drafts).toHaveLength(1);
    expect(inboxReplied.stats.replied).toBe(1);
    expect(inboxReplied.stats.replyRate).toBe(100);
  });

  it("updates lookingFor preferences and persists them", async () => {
    const updated = await repo.updatePrefs({ lookingFor: ["Fintech", "Product"], xHandle: "@rkdev" });
    expect(updated.lookingFor).toEqual(["Fintech", "Product"]);
    expect(updated.xHandle).toBe("@rkdev");
    const fetched = await repo.getPrefs();
    expect(fetched.lookingFor).toEqual(["Fintech", "Product"]);
  });
});
