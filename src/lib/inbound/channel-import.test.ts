import { describe, it, expect } from "vitest";
import { importChannels } from "./channel-import";
import { InMemoryJobsRepository, NeonJobsRepository } from "../jobs/repository";

describe("importChannels end-to-end with InMemoryJobsRepository", () => {
  it("ingests jobs, deduplicates across 3 channels into 1 row, and filters scam and batch", async () => {
    const repo = new InMemoryJobsRepository();

    // Clear default seed channels to test clean controlled channels
    const channels = await repo.listChannels();
    for (const c of channels) {
      await repo.removeChannel(c.id);
    }

    await repo.addChannel({ username: "chan1", kind: "jobs" });
    await repo.addChannel({ username: "chan2", kind: "jobs" });
    await repo.addChannel({ username: "chan3", kind: "jobs" });

    // Multi-job post on chan1
    const multiJobHtml = `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="chan1/101">
          <time datetime="${new Date().toISOString()}"></time>
          <div class="tgme_widget_message_text">
            Stripe is hiring Frontend Engineer
            Location: Remote
            Apply: https://stripe.com/jobs/fe1

            Stripe is hiring Backend Engineer
            Location: Remote
            Apply: https://stripe.com/jobs/be2
          </div>
        </div>
      </div>
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="chan1/102">
          <time datetime="${new Date().toISOString()}"></time>
          <div class="tgme_widget_message_text">
            Scam job! Registration fee of Rs 500 required.
            Apply: https://scam.example.com/apply
          </div>
        </div>
      </div>
    `;

    // Same job posted on chan2 (duplicate of Stripe FE)
    const chan2Html = `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="chan2/201">
          <time datetime="${new Date().toISOString()}"></time>
          <div class="tgme_widget_message_text">
            Stripe Frontend Engineer opening!
            Link: https://stripe.com/jobs/fe1
          </div>
        </div>
      </div>
    `;

    // Same job posted on chan3 (duplicate of Stripe FE)
    const chan3Html = `
      <div class="tgme_widget_message_wrap">
        <div class="tgme_widget_message" data-post="chan3/301">
          <time datetime="${new Date().toISOString()}"></time>
          <div class="tgme_widget_message_text">
            Great role: Frontend Engineer at Stripe!
            Apply here: https://stripe.com/jobs/fe1
          </div>
        </div>
      </div>
    `;

    const fakeFetch: typeof fetch = async (url) => {
      const u = String(url);
      if (u.includes("chan1")) return new Response(multiJobHtml, { status: 200 });
      if (u.includes("chan2")) return new Response(chan2Html, { status: 200 });
      if (u.includes("chan3")) return new Response(chan3Html, { status: 200 });
      return new Response("", { status: 404 });
    };

    const res = await importChannels({
      repo,
      fetchFn: fakeFetch,
      dnsLookupFn: async () => [{ address: "93.184.216.34", family: 4 }],
      budgetMs: 10000,
    });

    expect(res.totalSeen).toBe(4);
    // 2 Stripe jobs from chan1; chan2 and chan3 are duplicates; scam post flagged
    expect(res.totalFlagged).toBe(1);
    expect(res.totalKept).toBe(2);

    // Verify repository has exactly 2 Stripe jobs
    const { jobs, total } = await repo.getJobs({ view: "inbox" });
    expect(total).toBe(2);

    const stripeFE = jobs.find((j) => j.url.includes("stripe.com/jobs/fe1"));
    expect(stripeFE).toBeDefined();
    // Raw should preserve channel and messageId
    const raw = stripeFE?.raw as { channel?: string; messageId?: number };
    expect(raw.channel).toBe("chan1");
    expect(raw.messageId).toBe(101);

    // Verify channel counters updated
    const updatedChan1 = (await repo.listChannels()).find((c) => c.username === "chan1");
    expect(updatedChan1?.seen_total).toBe(2);
    expect(updatedChan1?.flagged_total).toBe(1);
    expect(updatedChan1?.kept_total).toBe(2);
    expect(updatedChan1?.last_message_id).toBe(102);
  });
});

describe("Repository parity for InboundChannel methods", () => {
  it("InMemoryJobsRepository and NeonJobsRepository exhibit identical behavior", async () => {
    const inMem = new InMemoryJobsRepository();

    // Mock SQL for NeonJobsRepository
    interface ChannelMockRow {
      id: string;
      username: string;
      kind: "jobs" | "hackathons";
      title: string | null;
      enabled: boolean;
      last_message_id: number;
      last_run_at: string | null;
      last_error: string | null;
      seen_total: number;
      kept_total: number;
      flagged_total: number;
      added_at: string;
    }
    const channelsDb = new Map<string, ChannelMockRow>();
    const mockSql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const q = strings.join(" ").replace(/\s+/g, " ").trim();

      if (q.startsWith("SELECT id, username, title, kind, enabled")) {
        let rows = Array.from(channelsDb.values());
        if (q.includes("WHERE kind =")) {
          const kind = values[0] as "jobs" | "hackathons";
          rows = rows.filter((r) => r.kind === kind);
        }
        return rows.sort((a, b) => a.added_at.localeCompare(b.added_at));
      }

      if (q.startsWith("INSERT INTO inbound_channels")) {
        const username = values[0] as string;
        const kind = (values[1] as "jobs" | "hackathons") || "jobs";
        const title = (values[2] as string) || null;
        const existing = Array.from(channelsDb.values()).find((c) => c.username === username);
        if (existing) {
          if (title) existing.title = title;
          return [existing];
        }
        const created: ChannelMockRow = {
          id: `neon-chan-${channelsDb.size + 1}`,
          username,
          kind,
          title: title || null,
          enabled: true,
          last_message_id: 0,
          last_run_at: null,
          last_error: null,
          seen_total: 0,
          kept_total: 0,
          flagged_total: 0,
          added_at: new Date().toISOString(),
        };
        channelsDb.set(created.id, created);
        return [created];
      }

      if (q.startsWith("UPDATE inbound_channels SET enabled =")) {
        const enabled = Boolean(values[0]);
        const id = values[1] as string;
        const row = channelsDb.get(id);
        if (row) row.enabled = enabled;
        return [];
      }

      if (q.startsWith("DELETE FROM inbound_channels")) {
        const id = values[0] as string;
        channelsDb.delete(id);
        return [];
      }

      if (q.startsWith("UPDATE inbound_channels SET last_message_id =")) {
        const lastMsgId = Number(values[0] || 0);
        const seen = Number(values[1] || 0);
        const kept = Number(values[2] || 0);
        const flagged = Number(values[3] || 0);
        const err = (values[4] as string) || null;
        const id = values[5] as string;
        const row = channelsDb.get(id);
        if (row) {
          row.last_message_id = Math.max(row.last_message_id, lastMsgId);
          row.seen_total += seen;
          row.kept_total += kept;
          row.flagged_total += flagged;
          row.last_run_at = new Date().toISOString();
          row.last_error = err;
        }
        return [];
      }

      return [];
    }) as unknown as ConstructorParameters<typeof NeonJobsRepository>[0];

    const neon = new NeonJobsRepository(mockSql);

    // 1. Initial seeds in InMemory
    const inMemList = await inMem.listChannels();
    expect(inMemList.length).toBeGreaterThanOrEqual(14);

    // 2. Add channel on both
    const addedInMem = await inMem.addChannel({ username: "test_tech_jobs", kind: "jobs", title: "Test Tech Jobs" });
    const addedNeon = await neon.addChannel({ username: "test_tech_jobs", kind: "jobs", title: "Test Tech Jobs" });

    expect(addedInMem.username).toBe("test_tech_jobs");
    expect(addedNeon.username).toBe("test_tech_jobs");
    expect(addedInMem.kind).toBe("jobs");
    expect(addedNeon.kind).toBe("jobs");

    // 3. Set enabled
    await inMem.setChannelEnabled(addedInMem.id, false);
    await neon.setChannelEnabled(addedNeon.id, false);

    const checkInMem = (await inMem.listChannels()).find((c) => c.username === "test_tech_jobs");
    const checkNeon = (await neon.listChannels()).find((c) => c.username === "test_tech_jobs");
    expect(checkInMem?.enabled).toBe(false);
    expect(checkNeon?.enabled).toBe(false);

    // 4. Record run stats
    await inMem.recordChannelRun(addedInMem.id, { lastMessageId: 550, seen: 10, kept: 2, flagged: 1, error: null });
    await neon.recordChannelRun(addedNeon.id, { lastMessageId: 550, seen: 10, kept: 2, flagged: 1, error: null });

    const runInMem = (await inMem.listChannels()).find((c) => c.username === "test_tech_jobs");
    const runNeon = (await neon.listChannels()).find((c) => c.username === "test_tech_jobs");
    expect(runInMem?.last_message_id).toBe(550);
    expect(runNeon?.last_message_id).toBe(550);
    expect(runInMem?.seen_total).toBe(10);
    expect(runNeon?.seen_total).toBe(10);
    expect(runInMem?.kept_total).toBe(2);
    expect(runNeon?.kept_total).toBe(2);

    // 5. Remove channel
    await inMem.removeChannel(addedInMem.id);
    await neon.removeChannel(addedNeon.id);

    expect((await inMem.listChannels()).some((c) => c.username === "test_tech_jobs")).toBe(false);
    expect((await neon.listChannels()).some((c) => c.username === "test_tech_jobs")).toBe(false);
  });
});
