import { describe, it, expect, vi } from "vitest";
import { fetchHackathonRules, computeRulesHash, getRulesUrl } from "./rules-fetcher";
import { HostThrottler } from "../net/throttle";

describe("Hackathon Rules Fetcher & Offline Caching", () => {
  it("derives canonical rules URL correctly", () => {
    expect(getRulesUrl("https://devpost.com/software/my-hack", "devpost")).toBe("https://devpost.com/software/my-hack/rules");
    expect(getRulesUrl("https://devpost.com/software/my-hack/rules", "devpost")).toBe("https://devpost.com/software/my-hack/rules");
    expect(getRulesUrl("https://ethindia2026.devfolio.co", "devfolio")).toBe("https://ethindia2026.devfolio.co");
  });

  it("computes reproducible rules hash", () => {
    const text = "   Rules and Eligibility: All developers welcome.  ";
    const hash1 = computeRulesHash(text);
    const hash2 = computeRulesHash("Rules and Eligibility: All developers welcome.");
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBe(32);
  });

  it("fetches rules safely with mock fetcher (no live network)", async () => {
    const throttler = new HostThrottler({ defaultMinGapMs: 10 });
    const fakeHtml = `
      <html>
        <body>
          <h1>Official Rules</h1>
          <p>Participants may enter solo or in teams of up to 4.</p>
          <p>Free entry. Open worldwide including India.</p>
          <p>Prizes: $50,000 in cash awards.</p>
        </body>
      </html>
    `;

    const mockFetcher = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: fakeHtml,
    });

    const res = await fetchHackathonRules("https://hack-test.devpost.com", "devpost", {
      fetchFn: mockFetcher,
      throttler,
    });

    expect(res.rulesUrl).toBe("https://hack-test.devpost.com/rules");
    expect(res.rulesText).toContain("Official Rules");
    expect(res.rulesText).toContain("Participants may enter solo");
    expect(res.rulesText).not.toContain("<html>");
    expect(res.rulesHash).toBeDefined();
    expect(res.rulesHash.length).toBe(32);
    expect(mockFetcher).toHaveBeenCalledTimes(1);
  });

  it("handles HTTP errors or network blocks safely without throwing", async () => {
    const throttler = new HostThrottler({ defaultMinGapMs: 10 });
    const mockFetcher = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      error: "Access Forbidden",
    });

    const res = await fetchHackathonRules("https://blocked-hack.devpost.com", "devpost", {
      fetchFn: mockFetcher,
      throttler,
    });

    expect(res.rulesText).toBe("");
    expect(res.error).toContain("Access Forbidden");
  });
});
