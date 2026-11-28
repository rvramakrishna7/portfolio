export interface ThrottleOptions {
  minGapMs?: number;
  deadline?: number;
  sleepFn?: (ms: number) => Promise<void>;
  nowFn?: () => number;
}

export class HostThrottler {
  private lastRequestTimes = new Map<string, number>();
  private defaultMinGapMs: number;
  private sleepFn: (ms: number) => Promise<void>;
  private nowFn: () => number;

  constructor(options?: {
    defaultMinGapMs?: number;
    sleepFn?: (ms: number) => Promise<void>;
    nowFn?: () => number;
  }) {
    this.defaultMinGapMs = options?.defaultMinGapMs ?? 1000;
    this.sleepFn =
      options?.sleepFn ??
      ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.nowFn = options?.nowFn ?? Date.now;
  }

  /**
   * Throttles requests per host.
   * Returns true if request can proceed, or false if waiting would exceed deadline.
   */
  async throttle(host: string, options?: ThrottleOptions): Promise<boolean> {
    const minGap = options?.minGapMs ?? this.defaultMinGapMs;
    const deadline = options?.deadline;
    const now = (options?.nowFn ?? this.nowFn)();
    const sleep = options?.sleepFn ?? this.sleepFn;

    const normalizedHost = host.toLowerCase().trim();
    const lastTime = this.lastRequestTimes.get(normalizedHost) ?? 0;
    const elapsed = now - lastTime;

    if (elapsed < minGap) {
      const waitMs = minGap - elapsed;
      if (deadline !== undefined && now + waitMs >= deadline) {
        return false; // Deadline would be exceeded; do not wait
      }
      await sleep(waitMs);
    }

    const afterNow = (options?.nowFn ?? this.nowFn)();
    this.lastRequestTimes.set(normalizedHost, afterNow);
    return true;
  }

  reset(): void {
    this.lastRequestTimes.clear();
  }
}

// Global throttler instance for runtime use
const defaultGlobalGap =
  typeof process !== "undefined" && process.env.NODE_ENV === "test" && !process.env.THROTTLE_MIN_GAP_MS
    ? 0
    : 1000;
export const globalThrottler = new HostThrottler({ defaultMinGapMs: defaultGlobalGap });
