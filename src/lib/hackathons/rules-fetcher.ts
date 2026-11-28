import { createHash } from "crypto";
import { safeFetch, SafeFetchOptions } from "../inbound/safe-fetch";
import { HostThrottler, globalThrottler } from "../net/throttle";
import { stripHtml } from "../jobs/clean";
import { safeSlice, cleanText } from "../text/sanitize";

export interface RulesFetchOptions {
  fetchFn?: (url: string, opts?: SafeFetchOptions) => Promise<{ ok: boolean; status?: number; body?: string; text?: string; error?: string }>;
  throttler?: HostThrottler;
  deadline?: number;
}

export interface RulesFetchResult {
  rulesUrl: string;
  rulesText: string;
  rulesHash: string;
  error?: string;
}

/**
 * Derives the canonical rules URL for a hackathon:
 * - Devpost: <hackathon_url>/rules
 * - Devfolio: use hackathon URL directly or API fields
 * - Others: hackathon URL
 */
export function getRulesUrl(url: string, source: string): string {
  if (source === "devpost") {
    const clean = url.replace(/\/+$/, "");
    return clean.endsWith("/rules") ? clean : `${clean}/rules`;
  }
  return url;
}

/**
 * Computes SHA-256 hash of cleaned text for cache invalidation.
 */
export function computeRulesHash(text: string): string {
  const normalized = cleanText(text).trim().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

/**
 * Fetches public hackathon rules text safely with rate-limiting and HTML stripping.
 */
export async function fetchHackathonRules(
  url: string,
  source: string,
  opts?: RulesFetchOptions
): Promise<RulesFetchResult> {
  const rulesUrl = getRulesUrl(url, source);
  const throttler = opts?.throttler || globalThrottler;
  const fetcher = opts?.fetchFn || safeFetch;

  try {
    const urlObj = new URL(rulesUrl);
    const host = urlObj.hostname;

    // Respect 1 req/sec throttle
    const canProceed = await throttler.throttle(host, { deadline: opts?.deadline });
    if (!canProceed) {
      return {
        rulesUrl,
        rulesText: "",
        rulesHash: "",
        error: "Rate limit deadline exceeded",
      };
    }

    const res = await fetcher(rulesUrl, {
      timeoutMs: 8000,
      headers: {
        "User-Agent": "RamakrishnaJobDesk/1.0 (hackathon rules reader; personal)",
      },
    });

    const rawContent = ("body" in res && res.body) ? res.body : (("text" in res && res.text) ? res.text : "");
    if (!res.ok || !rawContent) {
      return {
        rulesUrl,
        rulesText: "",
        rulesHash: "",
        error: res.error || `HTTP error ${res.status}`,
      };
    }

    // Strip HTML tags and extract readable text
    const stripped = stripHtml(rawContent);
    const cleaned = cleanText(stripped);
    const truncated = safeSlice(cleaned, 8000);
    const rulesHash = computeRulesHash(truncated);

    return {
      rulesUrl,
      rulesText: truncated,
      rulesHash,
    };
  } catch (err: unknown) {
    return {
      rulesUrl,
      rulesText: "",
      rulesHash: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
