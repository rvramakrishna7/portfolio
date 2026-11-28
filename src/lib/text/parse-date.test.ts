import { describe, it, expect } from "vitest";
import { parseLooseDate, toIsoOrNull } from "./parse-date";

describe("Loose Date Parsing (src/lib/text/parse-date.ts)", () => {
  const fixedNow = new Date("2026-11-28T12:00:00.000Z").getTime();

  const cases: Array<{ input: string; expected: string | null; desc: string }> = [
    { input: "2026-11-28T10:00:00.000Z", expected: "2026-11-28T10:00:00.000Z", desc: "standard ISO" },
    { input: "just now", expected: new Date(fixedNow).toISOString(), desc: "just now" },
    { input: "today", expected: new Date(fixedNow).toISOString(), desc: "today" },
    { input: "yesterday", expected: new Date(fixedNow - 24 * 60 * 60 * 1000).toISOString(), desc: "yesterday" },
    { input: "12 hours ago", expected: new Date(fixedNow - 12 * 60 * 60 * 1000).toISOString(), desc: "12 hours ago" },
    { input: "1 hour ago", expected: new Date(fixedNow - 1 * 60 * 60 * 1000).toISOString(), desc: "1 hour ago" },
    { input: "30 minutes ago", expected: new Date(fixedNow - 30 * 60 * 1000).toISOString(), desc: "30 minutes ago" },
    { input: "3 days ago", expected: new Date(fixedNow - 3 * 24 * 60 * 60 * 1000).toISOString(), desc: "3 days ago" },
    { input: "1 day ago", expected: new Date(fixedNow - 1 * 24 * 60 * 60 * 1000).toISOString(), desc: "1 day ago" },
    { input: "2 weeks ago", expected: new Date(fixedNow - 14 * 24 * 60 * 60 * 1000).toISOString(), desc: "2 weeks ago" },
    { input: "1 week ago", expected: new Date(fixedNow - 7 * 24 * 60 * 60 * 1000).toISOString(), desc: "1 week ago" },
    { input: "1 month ago", expected: new Date(fixedNow - 30 * 24 * 60 * 60 * 1000).toISOString(), desc: "1 month ago" },
    { input: "Posted 3 days ago", expected: new Date(fixedNow - 3 * 24 * 60 * 60 * 1000).toISOString(), desc: "Posted 3 days ago" },
    { input: "Nov 21, 2026", expected: new Date(Date.UTC(2026, 10, 21, 12, 0, 0)).toISOString(), desc: "Nov 21, 2026" },
    { input: "November 21, 2026", expected: new Date(Date.UTC(2026, 10, 21, 12, 0, 0)).toISOString(), desc: "November 21, 2026" },
    { input: "21 Nov 2026", expected: new Date(Date.UTC(2026, 10, 21, 12, 0, 0)).toISOString(), desc: "21 Nov 2026" },
    { input: "21st November 2026", expected: new Date(Date.UTC(2026, 10, 21, 12, 0, 0)).toISOString(), desc: "21st November 2026" },
    { input: "Nov 21", expected: new Date(Date.UTC(2026, 10, 21, 12, 0, 0)).toISOString(), desc: "Nov 21 (current year)" },
    { input: "Oct 30, 2026", expected: new Date(Date.UTC(2026, 9, 30, 12, 0, 0)).toISOString(), desc: "Oct 30, 2026" },
    { input: "Dec 04, 2026", expected: new Date(Date.UTC(2026, 11, 4, 12, 0, 0)).toISOString(), desc: "Dec 04, 2026" },
    { input: "invalid random gibberish", expected: null, desc: "invalid string" },
    { input: "", expected: null, desc: "empty string" },
  ];

  for (const c of cases) {
    it(`parses ${c.desc} ("${c.input}")`, () => {
      const res = parseLooseDate(c.input, fixedNow);
      expect(res).toBe(c.expected);
    });
  }

  it("toIsoOrNull returns valid ISO or null for PostgreSQL timestamptz safety", () => {
    expect(toIsoOrNull("12 hours ago")).not.toBeNull();
    expect(toIsoOrNull("garbage")).toBeNull();
    expect(toIsoOrNull(null)).toBeNull();
  });
});
