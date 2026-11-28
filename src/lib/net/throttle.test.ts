import { describe, it, expect } from "vitest";
import { HostThrottler } from "./throttle";

describe("HostThrottler (src/lib/net/throttle.ts)", () => {
  it("allows immediate first request and spaces subsequent requests by minGapMs", async () => {
    let fakeTime = 10000;
    const sleeps: number[] = [];

    const throttler = new HostThrottler({
      defaultMinGapMs: 1000,
      nowFn: () => fakeTime,
      sleepFn: async (ms) => {
        sleeps.push(ms);
        fakeTime += ms;
      },
    });

    // First request: should proceed immediately
    const ok1 = await throttler.throttle("t.me");
    expect(ok1).toBe(true);
    expect(sleeps.length).toBe(0);

    // Second request immediately after (elapsed = 0): should wait 1000ms
    const ok2 = await throttler.throttle("t.me");
    expect(ok2).toBe(true);
    expect(sleeps).toEqual([1000]);

    // Request to a DIFFERENT host: should proceed immediately without waiting
    const okOther = await throttler.throttle("api.devfolio.co");
    expect(okOther).toBe(true);
    expect(sleeps.length).toBe(1);

    // Third request to t.me after 400ms: should wait 600ms
    fakeTime += 400;
    const ok3 = await throttler.throttle("t.me");
    expect(ok3).toBe(true);
    expect(sleeps).toEqual([1000, 600]);
  });

  it("stops and returns false if waiting would exceed deadline", async () => {
    let fakeTime = 1000;
    const sleeps: number[] = [];

    const throttler = new HostThrottler({
      defaultMinGapMs: 1000,
      nowFn: () => fakeTime,
      sleepFn: async (ms) => {
        sleeps.push(ms);
        fakeTime += ms;
      },
    });

    // First request
    await throttler.throttle("devpost.com");

    // Second request with deadline in 500ms (needs 1000ms wait): should return false and not sleep
    const deadline = fakeTime + 500;
    const ok = await throttler.throttle("devpost.com", { deadline });
    expect(ok).toBe(false);
    expect(sleeps.length).toBe(0);
  });
});
