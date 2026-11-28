import { RawHackathonItem } from "../types";
import { HostThrottler, globalThrottler } from "../../net/throttle";

export interface FetchDevpostOptions {
  fetchFn?: typeof fetch;
  deadline?: number;
  throttler?: HostThrottler;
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

      return {
        source: "devpost",
        externalId,
        title,
        organizer: (h.organization_name as string) || "Devpost Community",
        url: hackUrl,
        mode: "online", // Devpost listed open challenges are primarily online
        isFree: true, // Devpost hackathons are free to enter
        prizeText,
        description: themes ? `Themes: ${themes}. Submission period: ${h.submission_period_dates || "Open"}` : undefined,
        raw: h,
      };
    });

    return { items };
  } catch (err: unknown) {
    return { items: [], error: err instanceof Error ? err.message : String(err) };
  }
}
