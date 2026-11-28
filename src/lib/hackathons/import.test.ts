import { describe, it, expect, beforeEach } from "vitest";
import { importHackathons } from "./import";
import { InMemoryJobsRepository, NeonJobsRepository } from "../jobs/repository";

describe("Hackathon Import & Deduplication (src/lib/hackathons/import.ts)", () => {
  let repo: InMemoryJobsRepository;

  beforeEach(() => {
    repo = new InMemoryJobsRepository();
  });

  it("imports and classifies hackathons, deduplicating across sources and keeping status", async () => {
    const fakeDevpostData = {
      hackathons: [
        {
          id: "dp-1",
          title: "AI Global Open",
          url: "https://aiglobal.devpost.com/",
          prize_amount: "$50,000",
          themes: [{ name: "AI" }],
        },
      ],
    };

    const fakeDevfolioData = {
      result: [
        {
          id: "df-1",
          slug: "aiglobal",
          name: "AI Global Open",
          is_online: true,
          location: "Online",
          // Same URL to verify deduplication
          hackathon_setting: { site: "https://aiglobal.devpost.com/" },
        },
        {
          id: "df-2",
          slug: "chennai-hacks",
          name: "Chennai Developer League",
          is_online: false,
          location: "Chennai, India",
          starts_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    };

    const fakeFetch: typeof fetch = async (url) => {
      const urlStr = String(url);
      if (urlStr.includes("devpost.com")) {
        return new Response(JSON.stringify(fakeDevpostData), { status: 200 });
      }
      if (urlStr.includes("devfolio.co")) {
        return new Response(JSON.stringify(fakeDevfolioData), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    };

    const importRes = await importHackathons({
      repo,
      fetchFn: fakeFetch,
    });

    expect(importRes.seen).toBeGreaterThanOrEqual(2);

    // List qualified hackathons
    const qualified = await repo.listHackathons({ tab: "qualified" });
    expect(qualified.length).toBeGreaterThanOrEqual(1);

    const first = qualified[0];
    expect(first.title).toBe("AI Global Open");
    expect(first.qualifies).toBe(true);

    // User updates status to 'interested'
    await repo.setHackathonStatus(first.id, "interested");

    // Second import run: should update but KEEP the user's status as 'interested'
    await importHackathons({
      repo,
      fetchFn: fakeFetch,
    });

    const saved = await repo.listHackathons({ tab: "saved" });
    expect(saved.some((h) => h.id === first.id && h.status === "interested")).toBe(true);
  });
});

describe("Repository Parity for Hackathons (InMemory vs Neon)", () => {
  it("upsert, list by tab, and status update match between repositories", async () => {
    const inMem = new InMemoryJobsRepository();

    // Mock SQL for NeonJobsRepository
    interface HackMockRow {
      id: string;
      source: string;
      external_id: string;
      title: string;
      organizer: string | null;
      url: string;
      mode: string;
      location: string | null;
      fee_inr: number | null;
      fee_known: boolean;
      prize_text: string | null;
      prize_cash_inr: number | null;
      has_cash: boolean;
      has_gadget: boolean;
      has_job: boolean;
      certificate_only: boolean;
      deadline: string | null;
      starts_at: string | null;
      ends_at: string | null;
      india_ok: boolean;
      qualifies: boolean;
      reject_reason: string | null;
      why: string[];
      status: string;
      raw: Record<string, unknown> | null;
      first_seen_at: string;
      updated_at: string;
      is_new?: boolean;
    }

    const hackDb = new Map<string, HackMockRow>();
    const mockSql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const q = strings.join(" ").replace(/\s+/g, " ").trim();

      if (q.startsWith("INSERT INTO hackathons")) {
        const source = String(values[0]);
        const externalId = String(values[1]);
        const title = String(values[2]);
        const key = `${source}:${externalId}`;
        const existing = hackDb.get(key);

        if (existing) {
          existing.title = title;
          existing.updated_at = new Date().toISOString();
          existing.is_new = false;
          return [existing];
        }

        const created: HackMockRow = {
          id: `neon-hack-${hackDb.size + 1}`,
          source,
          external_id: externalId,
          title,
          organizer: (values[3] as string) || null,
          url: String(values[4]),
          mode: String(values[5] || "unknown"),
          location: (values[6] as string) || null,
          fee_inr: values[7] !== null ? Number(values[7]) : null,
          fee_known: Boolean(values[8]),
          prize_text: (values[9] as string) || null,
          prize_cash_inr: values[10] !== null ? Number(values[10]) : null,
          has_cash: Boolean(values[11]),
          has_gadget: Boolean(values[12]),
          has_job: Boolean(values[13]),
          certificate_only: Boolean(values[14]),
          deadline: values[15] ? new Date(String(values[15])).toISOString() : null,
          starts_at: values[16] ? new Date(String(values[16])).toISOString() : null,
          ends_at: values[17] ? new Date(String(values[17])).toISOString() : null,
          india_ok: Boolean(values[18]),
          qualifies: Boolean(values[19]),
          reject_reason: (values[20] as string) || null,
          why: Array.isArray(values[21]) ? (values[21] as string[]) : [],
          status: "new",
          raw: (values[22] as Record<string, unknown>) || null,
          first_seen_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_new: true,
        };
        hackDb.set(key, created);
        return [created];
      }

      if (q.startsWith("SELECT * FROM hackathons")) {
        let rows = Array.from(hackDb.values());
        if (q.includes("qualifies = true")) {
          rows = rows.filter((r) => r.qualifies && r.status !== "skipped");
        } else if (q.includes("qualifies = false")) {
          rows = rows.filter((r) => !r.qualifies && r.status !== "skipped");
        } else if (q.includes("status IN ('interested', 'registered')")) {
          rows = rows.filter((r) => r.status === "interested" || r.status === "registered");
        }
        return rows;
      }

      if (q.startsWith("UPDATE hackathons SET status =")) {
        const status = String(values[0]);
        const id = String(values[1]);
        for (const row of hackDb.values()) {
          if (row.id === id) {
            row.status = status;
          }
        }
        return [];
      }

      return [];
    }) as unknown as ConstructorParameters<typeof NeonJobsRepository>[0];

    const neon = new NeonJobsRepository(mockSql);

    const input = {
      source: "devpost",
      externalId: "hack-parity-1",
      title: "Parity AI Challenge",
      url: "https://parity.devpost.com",
      qualifies: true,
      hasCash: true,
      prizeCashInr: 500000,
    };

    const resInMem = await inMem.upsertHackathon(input);
    const resNeon = await neon.upsertHackathon(input);

    expect(resInMem.hackathon.title).toBe(resNeon.hackathon.title);
    expect(resInMem.hackathon.qualifies).toBe(resNeon.hackathon.qualifies);

    // Status update parity
    await inMem.setHackathonStatus(resInMem.hackathon.id, "registered");
    await neon.setHackathonStatus(resNeon.hackathon.id, "registered");

    const savedInMem = await inMem.listHackathons({ tab: "saved" });
    const savedNeon = await neon.listHackathons({ tab: "saved" });

    expect(savedInMem.length).toBe(1);
    expect(savedNeon.length).toBe(1);
    expect(savedInMem[0].status).toBe(savedNeon[0].status);
  });
});
