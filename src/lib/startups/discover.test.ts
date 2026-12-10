import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryStartupsRepository } from "./repository";
import { discoverStartupsForProfile, scoreYcCompanyForResume } from "./discover";
import { discoverFoundersForStartup } from "./find-founders";
import { MockSearchProvider } from "../search/provider";

describe("Automated Startup & Founder Discovery (offline)", () => {
  let repo: InMemoryStartupsRepository;

  beforeEach(() => {
    repo = new InMemoryStartupsRepository();
  });

  it("ranks YC companies against candidate resume skills and deduplicates on repeat discovery", async () => {
    const sampleYc = [
      {
        name: "AgentFlow AI",
        one_liner: "TypeScript and PostgreSQL workflow automation for AI agents",
        website: "https://agentflow.test",
        batch: "W26",
        team_size: 12,
        all_locations: "Bengaluru, India; Remote",
        industry: "B2B",
        tags: ["AI", "Developer Tools"],
        isHiring: true,
        status: "Active",
      },
      {
        name: "BrickStore",
        one_liner: "Local furniture warehouse",
        website: "https://brickstore.test",
        batch: "S18",
        team_size: 300,
        all_locations: "Ohio",
        industry: "Retail",
        tags: ["Consumer"],
        isHiring: false,
        status: "Active",
      },
    ];

    const scoreAi = scoreYcCompanyForResume(sampleYc[0], ["Engineering", "Data & AI"], ["typescript", "ai", "postgresql"]);
    const scoreRetail = scoreYcCompanyForResume(sampleYc[1], ["Engineering", "Data & AI"], ["typescript", "ai", "postgresql"]);
    expect(scoreAi).toBeGreaterThan(scoreRetail);

    const fakeFetch = async () =>
      new Response(JSON.stringify(sampleYc), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    const first = await discoverStartupsForProfile(repo, {
      limit: 25,
      fetchFn: fakeFetch as typeof fetch,
      searchProvider: { name: "none", isConfigured: () => false, search: async () => [] },
    });
    expect(first.added).toBeGreaterThanOrEqual(14);
    expect(first.skipped).toBe(0);

    const second = await discoverStartupsForProfile(repo, {
      limit: 25,
      fetchFn: fakeFetch as typeof fetch,
      searchProvider: { name: "none", isConfigured: () => false, search: async () => [] },
    });
    expect(second.added).toBe(0);
    expect(second.skipped).toBeGreaterThanOrEqual(14);
  });

  it("discovers founders via mocked Serper LinkedIn results, Hunter domain search, and website email scan", async () => {
    const startup = await repo.createStartup({
      name: "AgentFlow AI",
      website: "https://agentflow.test",
      tags: ["AI"],
    });

    const mockSearch = new MockSearchProvider();
    mockSearch.setResults("AgentFlow AI", [
      {
        title: "Riya Verma - Co-founder & CTO at AgentFlow AI | LinkedIn",
        link: "https://www.linkedin.com/in/riyaverma",
        snippet: "Co-founder & CTO building AgentFlow AI",
      },
    ]);

    const fakeHunter = async () => ({
      ok: true,
      data: [
        {
          email: "arjun@agentflow.test",
          firstName: "Arjun",
          lastName: "Kapoor",
          position: "Founder & CEO",
          department: "executive",
          confidence: 95,
          linkedin: "https://www.linkedin.com/in/arjunkapoor",
          verification: "valid" as const,
          sources: 2,
        },
      ],
    });

    const prevSeed = process.env.E2E_SEED;
    process.env.E2E_SEED = "0";
    const fakeFetcher = async () => ({
      ok: true,
      status: 200,
      finalUrl: "https://agentflow.test",
      body: "Contact us at founders@agentflow.test",
    });

    const result = await discoverFoundersForStartup(repo, startup, {
      searchProvider: mockSearch,
      hunterDomainSearch: fakeHunter as never,
      fetcher: fakeFetcher as never,
    });
    process.env.E2E_SEED = prevSeed;

    expect(result.added.length).toBe(3);
    expect(result.added.some((c) => c.email === "arjun@agentflow.test" && c.verified)).toBe(true);
    expect(result.added.some((c) => c.name === "Riya Verma" && c.linkedinUrl?.includes("riyaverma"))).toBe(true);
    expect(result.added.some((c) => c.email === "founders@agentflow.test")).toBe(true);
  });
});
