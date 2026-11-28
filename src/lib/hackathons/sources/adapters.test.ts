import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fetchDevpostHackathons } from "./devpost";
import { fetchDevfolioHackathons } from "./devfolio";

describe("Hackathon Source Adapters with Fixtures", () => {
  it("parses real Devpost fixture into RawHackathonItems", async () => {
    const fixturePath = path.resolve(__dirname, "../__fixtures__/devpost.json");
    const fixtureData = fs.readFileSync(fixturePath, "utf8");

    const fakeFetch: typeof fetch = async () => {
      return new Response(fixtureData, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const res = await fetchDevpostHackathons({ fetchFn: fakeFetch });
    expect(res.error).toBeUndefined();
    expect(res.items.length).toBeGreaterThan(0);

    const first = res.items[0];
    expect(first.source).toBe("devpost");
    expect(first.title).toBeDefined();
    expect(first.url).toMatch(/^https?:\/\//);
    expect(first.isFree).toBe(true);
  });

  it("parses real Devfolio fixture into RawHackathonItems", async () => {
    const fixturePath = path.resolve(__dirname, "../__fixtures__/devfolio.json");
    const fixtureData = fs.readFileSync(fixturePath, "utf8");

    const fakeFetch: typeof fetch = async () => {
      return new Response(fixtureData, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const res = await fetchDevfolioHackathons({ fetchFn: fakeFetch });
    expect(res.error).toBeUndefined();
    expect(res.items.length).toBeGreaterThan(0);

    const first = res.items[0];
    expect(first.source).toBe("devfolio");
    expect(first.title).toBeDefined();
    expect(first.url).toContain("devfolio.co");
    expect(first.isFree).toBe(true);
  });

  it("handles Devpost HTTP 429 and HTTP 503 without crashing or retrying", async () => {
    let callCount = 0;
    const fakeFetch429: typeof fetch = async () => {
      callCount++;
      return new Response("Too Many Requests", { status: 429 });
    };
    const res429 = await fetchDevpostHackathons({ fetchFn: fakeFetch429 });
    expect(callCount).toBe(1);
    expect(res429.error).toContain("429");
    expect(res429.items).toEqual([]);

    callCount = 0;
    const fakeFetch503: typeof fetch = async () => {
      callCount++;
      return new Response("Service Unavailable", { status: 503 });
    };
    const res503 = await fetchDevpostHackathons({ fetchFn: fakeFetch503 });
    expect(callCount).toBe(1);
    expect(res503.error).toContain("503");
    expect(res503.items).toEqual([]);
  });

  it("handles Devfolio HTTP 429 and HTTP 503 without crashing or retrying", async () => {
    let callCount = 0;
    const fakeFetch429: typeof fetch = async () => {
      callCount++;
      return new Response("Too Many Requests", { status: 429 });
    };
    const res429 = await fetchDevfolioHackathons({ fetchFn: fakeFetch429 });
    expect(callCount).toBe(1);
    expect(res429.error).toContain("429");
    expect(res429.items).toEqual([]);

    callCount = 0;
    const fakeFetch503: typeof fetch = async () => {
      callCount++;
      return new Response("Service Unavailable", { status: 503 });
    };
    const res503 = await fetchDevfolioHackathons({ fetchFn: fakeFetch503 });
    expect(callCount).toBe(1);
    expect(res503.error).toContain("503");
    expect(res503.items).toEqual([]);
  });
});
