import { RawHackathonItem } from "../types";
import { HostThrottler, globalThrottler } from "../../net/throttle";
import { parseLooseDate } from "../../text/parse-date";

export interface FetchDevpostOptions {
  fetchFn?: typeof fetch;
  deadline?: number;
  throttler?: HostThrottler;
}

/**
 * Parses Devpost submission_period_dates string (e.g. "Oct 30 - Dec 04, 2026") into an ISO deadline.
 * Extracts the end date and treats it as the end of the day in UTC (23:59:59Z).
 */
export function parseDevpostDeadline(periodStr?: string | null, timeLeftStr?: string | null): string | null {
  if (timeLeftStr) {
    const leftMatch = timeLeftStr.match(/^(\d+)\s*days?\s*left$/i);
    if (leftMatch) {
      const days = parseInt(leftMatch[1], 10);
      const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      target.setUTCHours(23, 59, 59, 999);
      return target.toISOString();
    }
  }

  if (!periodStr) return null;
  // e.g. "Oct 30 - Dec 04, 2026" or "Nov 01, 2026 - Dec 15, 2026"
  const parts = periodStr.split(/\s*[-–\u2014]\s*/);
  const endPart = parts[parts.length - 1]?.trim();
  if (!endPart) return null;

  // If year is in endPart (e.g. "Dec 04, 2026")
  const parsed = parseLooseDate(endPart);
  if (parsed) {
    const d = new Date(parsed);
    d.setUTCHours(23, 59, 59, 999);
    return d.toISOString();
  }

  // If year was only at the end of startPart or omitted
  const yearMatch = periodStr.match(/\b(202\d)\b/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getUTCFullYear());
  const parsedWithYear = parseLooseDate(`${endPart}, ${year}`);
  if (parsedWithYear) {
    const d = new Date(parsedWithYear);
    d.setUTCHours(23, 59, 59, 999);
    return d.toISOString();
  }

  return null;
}

export async function fetchDevpostHackathons(opts?: FetchDevpostOptions): Promise<{
  items: RawHackathonItem[];
  error?: string;
}> {
  const fetchFn = opts?.fetchFn || fetch;
  const throttler = opts?.throttler || globalThrottler;
  const url = "https://devpost.com/api/hackathons?status[]=open&order_by=submission_period_dates";

  try {
    const canProceed = await throttler.throttle("devpost.com", { deadline: opts?.deadline });
    if (!canProceed) {
      return { items: [], error: "Deadline exceeded waiting for rate limit" };
    }

    const res = await fetchFn(url, {
      headers: {
        "User-Agent": "RamakrishnaJobDesk/1.0 (personal use)",
      },
    });

    if (!res.ok) {
      return { items: [], error: `Devpost API returned HTTP ${res.status}` };
    }

    const data = await res.json();
    if (!data.hackathons || !Array.isArray(data.hackathons)) {
      return { items: [] };
    }

    const items: RawHackathonItem[] = data.hackathons.map((h: Record<string, unknown>) => {
      const externalId = String(h.id || h.url || "");
      const title = String(h.title || "");
      const hackUrl = String(h.url || "");
      const prizeText = typeof h.prize_amount === "string" ? h.prize_amount.replace(/<[^>]+>/g, " ").trim() : undefined;
      const themes = Array.isArray(h.themes) ? h.themes.map((t: Record<string, unknown>) => String(t.name || "")).join(", ") : "";
      const periodDates = typeof h.submission_period_dates === "string" ? h.submission_period_dates : undefined;
      const timeLeft = typeof h.time_left_to_submission === "string" ? h.time_left_to_submission : undefined;
      const deadline = parseDevpostDeadline(periodDates, timeLeft);

      return {
        source: "devpost",
        externalId,
        title,
        organizer: (h.organization_name as string) || "Devpost Community",
        url: hackUrl,
        mode: "online", // Devpost listed open challenges are primarily online
        isFree: true, // Devpost hackathons are free to enter
        prizeText,
        description: themes ? `Themes: ${themes}. Submission period: ${periodDates || "Open"}` : undefined,
        deadline: deadline || undefined,
        raw: h,
      };
    });

    return { items };
  } catch (err: unknown) {
    return { items: [], error: err instanceof Error ? err.message : String(err) };
  }
}
